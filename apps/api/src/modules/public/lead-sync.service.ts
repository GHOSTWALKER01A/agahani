import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Lead, Prisma } from '@prisma/client';
import type { SpreadsheetProvider } from '@agahani/shared';
import type { Env } from '../../core/config/env';
import { withJobLock } from '../../core/database/job-lock';
import { PrismaService } from '../../core/database/prisma.service';
import {
  GoogleSheetsClient,
  type GoogleServiceAccount,
} from '../../integrations/spreadsheets/google-sheets.client';
import { MsExcelClient } from '../../integrations/spreadsheets/ms-excel.client';
import {
  buildLeadsXlsxBuffer,
  extractGoogleSheetId,
  toLeadSheetRow,
} from '../../integrations/spreadsheets/leads-workbook.builder';

export type { SpreadsheetProvider };

export interface StoredSheetConfig {
  provider?: SpreadsheetProvider;
  sheetId?: string;
  sheetUrl?: string;
  sheetTab?: string;
  ms365TableName?: string;
  autoSnapshotXlsx?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

/**
 * Coordinates multi-provider spreadsheet synchronization for household leads:
 * - Google Sheets API v4 (append, row update, DPDP blanking, full rebuild)
 * - Microsoft 365 Excel Online via Microsoft Graph API
 * - Local multi-sheet OOXML `.xlsx` snapshot (`exports/agahani-leads.xlsx`)
 */
@Injectable()
export class LeadSyncService {
  private readonly logger = new Logger(LeadSyncService.name);
  private readonly backoffMs = [2_000, 10_000, 30_000, 120_000, 300_000];
  private snapshotPromise: Promise<void> | null = null;
  private snapshotDirty = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    private readonly googleSheets: GoogleSheetsClient,
    private readonly msExcel: MsExcelClient,
  ) {}

  private exportsDir(): string {
    const dir = resolve(process.cwd(), 'exports');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    return dir;
  }

  private localLeadsWorkbookPath(): string {
    return resolve(this.exportsDir(), 'agahani-leads.xlsx');
  }

  private async readRuntimeConfig(): Promise<StoredSheetConfig> {
    const row = await this.prisma.leadSheetSettings.findUnique({ where: { id: 'default' } });
    return (row?.config ?? {}) as StoredSheetConfig;
  }

  private parseGoogleServiceAccount(): GoogleServiceAccount | null {
    const raw = this.config.get('GOOGLE_SERVICE_ACCOUNT_JSON', { infer: true });
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as GoogleServiceAccount;
      return parsed.client_email && parsed.private_key ? parsed : null;
    } catch {
      return null;
    }
  }

  private async resolveEffectiveConfig() {
    const runtime = await this.readRuntimeConfig();
    const googleSa = this.parseGoogleServiceAccount();
    const ms365Ready = this.msExcel.hasCredentials();

    const envSheetId = this.config.get('LEADS_SHEET_ID', { infer: true });
    const envSheetUrl = this.config.get('LEADS_SHEET_URL', { infer: true });
    const sheetId =
      runtime.sheetId ||
      extractGoogleSheetId(runtime.sheetUrl) ||
      extractGoogleSheetId(envSheetId) ||
      extractGoogleSheetId(envSheetUrl);
    const sheetTab =
      runtime.sheetTab || this.config.get('LEADS_SHEET_TAB', { infer: true }) || 'Leads';
    const ms365TableName =
      runtime.ms365TableName ||
      this.config.get('MS365_TABLE_NAME', { infer: true }) ||
      'AgahaniLeads';
    const ms365WebUrl = this.config.get('MS365_WORKBOOK_WEB_URL', { infer: true });

    const defaultProvider: SpreadsheetProvider =
      googleSa && sheetId ? 'GOOGLE_SHEETS' : ms365Ready ? 'MICROSOFT_365' : 'LOCAL_XLSX';
    const provider: SpreadsheetProvider = runtime.provider ?? defaultProvider;

    const googleWebUrl =
      runtime.sheetUrl && runtime.sheetUrl.includes('docs.google.com')
        ? runtime.sheetUrl
        : sheetId
          ? `https://docs.google.com/spreadsheets/d/${sheetId}/edit`
          : envSheetUrl && envSheetUrl.includes('docs.google.com')
            ? envSheetUrl
            : undefined;

    const msWebUrl =
      runtime.sheetUrl && !runtime.sheetUrl.includes('docs.google.com')
        ? runtime.sheetUrl
        : ms365WebUrl || undefined;

    const sheetWebUrl = provider === 'MICROSOFT_365' ? msWebUrl : googleWebUrl || msWebUrl;
    const googleReady = Boolean(googleSa && sheetId);
    const cloudConfigured =
      provider === 'GOOGLE_SHEETS'
        ? googleReady
        : provider === 'MICROSOFT_365'
          ? ms365Ready
          : false;
    const autoSnapshotXlsx =
      runtime.autoSnapshotXlsx ??
      this.config.get('LEADS_AUTO_SNAPSHOT_XLSX', { infer: true }) ??
      true;

    return {
      provider,
      sheetId: sheetId ?? null,
      sheetTab,
      sheetWebUrl: sheetWebUrl ?? null,
      ms365TableName,
      googleReady,
      ms365Ready,
      hasGoogleCredentials: Boolean(googleSa),
      serviceAccountEmail: googleSa?.client_email ?? null,
      cloudConfigured,
      autoSnapshotXlsx,
      runtime,
    };
  }

  async getSyncStatus() {
    const cfg = await this.resolveEffectiveConfig();
    const [grouped, total, latestSynced] = await Promise.all([
      this.prisma.lead.groupBy({ by: ['sheetSyncStatus'], _count: { _all: true } }),
      this.prisma.lead.count(),
      this.prisma.lead.findFirst({
        where: { sheetSyncStatus: 'SYNCED' },
        orderBy: { updatedAt: 'desc' },
        select: { updatedAt: true, code: true },
      }),
    ]);

    const counts: Record<string, number> = {
      PENDING: 0,
      SYNCED: 0,
      RETRYING: 0,
      FAILED: 0,
      SKIPPED_UNCONFIGURED: 0,
    };
    for (const g of grouped) counts[g.sheetSyncStatus] = g._count._all;

    return {
      provider: cfg.provider,
      cloudConfigured: cfg.cloudConfigured,
      googleReady: cfg.googleReady,
      ms365Ready: cfg.ms365Ready,
      hasGoogleCredentials: cfg.hasGoogleCredentials,
      serviceAccountEmail: cfg.serviceAccountEmail,
      sheetId: cfg.sheetId,
      sheetTab: cfg.sheetTab,
      sheetWebUrl: cfg.sheetWebUrl,
      ms365TableName: cfg.ms365TableName,
      autoSnapshotXlsx: cfg.autoSnapshotXlsx,
      localWorkbookExists: existsSync(this.localLeadsWorkbookPath()),
      localWorkbookPath: 'exports/agahani-leads.xlsx',
      exportDownloadPath: '/backend/leads/export.xlsx',
      counts: { total, ...counts },
      lastSyncedAt: latestSynced?.updatedAt?.toISOString() ?? null,
      lastSyncedCode: latestSynced?.code ?? null,
      updatedAt: cfg.runtime.updatedAt ?? null,
    };
  }

  async saveSyncConfig(input: StoredSheetConfig, actorName: string) {
    const current = await this.readRuntimeConfig();
    const trimmedUrl = input.sheetUrl !== undefined ? input.sheetUrl.trim() : undefined;
    const extractedId = trimmedUrl ? extractGoogleSheetId(trimmedUrl) : undefined;
    const next: StoredSheetConfig = {
      ...current,
      ...(input.provider && { provider: input.provider }),
      ...(input.sheetUrl !== undefined && { sheetUrl: trimmedUrl || undefined }),
      ...(input.sheetId !== undefined
        ? { sheetId: extractGoogleSheetId(input.sheetId) ?? (input.sheetId.trim() || undefined) }
        : input.sheetUrl !== undefined
          ? { sheetId: extractedId }
          : {}),
      ...(input.sheetTab !== undefined && { sheetTab: input.sheetTab.trim() || 'Leads' }),
      ...(input.ms365TableName !== undefined && {
        ms365TableName: input.ms365TableName.trim() || 'AgahaniLeads',
      }),
      ...(input.autoSnapshotXlsx !== undefined && { autoSnapshotXlsx: input.autoSnapshotXlsx }),
      updatedAt: new Date().toISOString(),
      updatedBy: actorName,
    };
    // Unset values are left out, as in JSON.
    const config = JSON.parse(JSON.stringify(next)) as Prisma.InputJsonObject;
    await this.prisma.leadSheetSettings.upsert({
      where: { id: 'default' },
      create: { config },
      update: { config },
    });
    await this.writeLocalWorkbookSnapshot().catch(() => undefined);
    return this.getSyncStatus();
  }

  /** An error here must not stop the API. The nightly job sends leads that were not sent. */
  private inBackground(task: Promise<void>) {
    task.catch((err) =>
      this.logger.warn(`Lead sheet sync: ${err instanceof Error ? err.message : 'error'}`),
    );
  }

  enqueueLeadSync(leadId: string) {
    setTimeout(() => {
      this.inBackground(this.syncWithRetries(leadId, 0));
      void this.writeLocalWorkbookSnapshot().catch(() => undefined);
    }, 50);
  }

  enqueueLeadUpdate(leadId: string) {
    setTimeout(() => {
      this.inBackground(this.syncLeadUpdate(leadId));
      void this.writeLocalWorkbookSnapshot().catch(() => undefined);
    }, 50);
  }

  enqueueLeadErase(code: string, sheetRowNumber: number | null) {
    setTimeout(() => {
      this.inBackground(this.syncLeadErase(code, sheetRowNumber));
      void this.writeLocalWorkbookSnapshot().catch(() => undefined);
    }, 50);
  }

  async syncLeadUpdate(leadId: string): Promise<void> {
    const cfg = await this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured || cfg.provider !== 'GOOGLE_SHEETS') return;

    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) return;
    if (!lead.sheetRowNumber) {
      await this.syncWithRetries(lead.id, 0);
      return;
    }

    const sa = this.parseGoogleServiceAccount();
    if (!sa || !cfg.sheetId) return;

    try {
      const token = await this.googleSheets.getAccessToken(sa);
      const res = await this.googleSheets.updateRowValues(
        cfg.sheetId,
        cfg.sheetTab,
        lead.sheetRowNumber,
        toLeadSheetRow(lead),
        token,
      );
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Sheets row update ${res.status}: ${text.slice(0, 180)}`);
      }
      await this.prisma.lead.update({
        where: { id: lead.id },
        data: { sheetSyncStatus: 'SYNCED', sheetSyncError: null },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Row update error';
      this.logger.warn(`Lead ${lead.code} sheet update failed: ${msg}`);
      await this.prisma.lead
        .update({
          where: { id: lead.id },
          data: { sheetSyncStatus: 'FAILED', sheetSyncError: msg.slice(0, 400) },
        })
        .catch(() => undefined);
    }
  }

  async syncLeadErase(code: string, sheetRowNumber: number | null): Promise<void> {
    const cfg = await this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured || cfg.provider !== 'GOOGLE_SHEETS' || !sheetRowNumber || !cfg.sheetId)
      return;
    const sa = this.parseGoogleServiceAccount();
    if (!sa) return;

    try {
      const token = await this.googleSheets.getAccessToken(sa);
      const erasedRow = [
        code,
        '[ERASED ON DPDP REQUEST]',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        new Date().toISOString(),
      ];
      const res = await this.googleSheets.updateRowValues(
        cfg.sheetId,
        cfg.sheetTab,
        sheetRowNumber,
        erasedRow,
        token,
      );
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        this.logger.warn(
          `Sheet DPDP erasure blanking for ${code} returned HTTP ${res.status}: ${text.slice(0, 120)}`,
        );
      }
    } catch (err) {
      this.logger.warn(
        `Sheet DPDP erasure blanking for ${code} failed: ${err instanceof Error ? err.message : 'error'}`,
      );
    }
  }

  private async syncWithRetries(leadId: string, attempt: number): Promise<void> {
    const cfg = await this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured || cfg.provider === 'LOCAL_XLSX') {
      await this.prisma.lead
        .update({
          where: { id: leadId },
          data: { sheetSyncStatus: 'SKIPPED_UNCONFIGURED', sheetSyncError: null },
        })
        .catch(() => undefined);
      return;
    }

    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) return;

    try {
      let rowNumber: number | null = lead.sheetRowNumber ?? null;
      if (cfg.provider === 'GOOGLE_SHEETS') {
        rowNumber = await this.pushToGoogleSheet(lead, cfg.sheetId!, cfg.sheetTab);
      } else if (cfg.provider === 'MICROSOFT_365') {
        rowNumber = await this.msExcel.addTableRow(cfg.ms365TableName, toLeadSheetRow(lead));
      }

      await this.prisma.lead.update({
        where: { id: leadId },
        data: {
          sheetSyncStatus: 'SYNCED',
          sheetSyncAttempts: attempt + 1,
          sheetRowNumber: rowNumber,
          sheetSyncError: null,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown sheet sync error';
      const nextAttempt = attempt + 1;
      if (nextAttempt < this.backoffMs.length) {
        await this.prisma.lead
          .update({
            where: { id: leadId },
            data: {
              sheetSyncStatus: 'RETRYING',
              sheetSyncAttempts: nextAttempt,
              sheetSyncError: msg.slice(0, 400),
            },
          })
          .catch(() => undefined);
        setTimeout(() => {
          this.inBackground(this.syncWithRetries(leadId, nextAttempt));
        }, this.backoffMs[attempt]);
      } else {
        this.logger.error(
          `Lead ${lead.code} failed sheet sync after ${nextAttempt} attempts: ${msg}`,
        );
        await this.prisma.lead
          .update({
            where: { id: leadId },
            data: {
              sheetSyncStatus: 'FAILED',
              sheetSyncAttempts: nextAttempt,
              sheetSyncError: msg.slice(0, 400),
            },
          })
          .catch(() => undefined);
      }
    }
  }

  private async pushToGoogleSheet(
    lead: Lead,
    sheetId: string,
    sheetTab: string,
  ): Promise<number | null> {
    const sa = this.parseGoogleServiceAccount();
    if (!sa) throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON missing or invalid');
    const token = await this.googleSheets.getAccessToken(sa);
    const row = toLeadSheetRow(lead);

    if (lead.sheetRowNumber) {
      const putRes = await this.googleSheets.updateRowValues(
        sheetId,
        sheetTab,
        lead.sheetRowNumber,
        row,
        token,
      );
      if (putRes.ok) return lead.sheetRowNumber;
    }

    return this.googleSheets.appendRow(sheetId, sheetTab, row, token);
  }

  async testConnection() {
    const cfg = await this.resolveEffectiveConfig();
    if (cfg.provider === 'LOCAL_XLSX') {
      await this.writeLocalWorkbookSnapshot();
      return {
        ok: true,
        provider: cfg.provider,
        message:
          'Local multi-sheet .xlsx workbook updated at exports/agahani-leads.xlsx (no cloud spreadsheet credentials set yet).',
      };
    }

    if (cfg.provider === 'GOOGLE_SHEETS') {
      const sa = this.parseGoogleServiceAccount();
      if (!sa)
        return {
          ok: false,
          provider: cfg.provider,
          message: 'GOOGLE_SERVICE_ACCOUNT_JSON is not set in apps/api/.env.',
        };
      if (!cfg.sheetId)
        return {
          ok: false,
          provider: cfg.provider,
          message: 'Paste your Google Sheet URL or ID in Spreadsheet Configuration above.',
        };

      try {
        const { res } = await this.googleSheets.getSpreadsheetMeta(sa, cfg.sheetId);
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          return {
            ok: false,
            provider: cfg.provider,
            message: `Google Sheets API ${res.status}: share the sheet as Editor with ${sa.client_email}. (${text.slice(0, 120)})`,
          };
        }
        const meta = (await res.json()) as {
          properties?: { title?: string };
          sheets?: { properties?: { title?: string } }[];
        };
        const tabs = (meta.sheets ?? []).map((s) => s.properties?.title).filter(Boolean);
        return {
          ok: true,
          provider: cfg.provider,
          title: meta.properties?.title ?? 'Google Sheet',
          tabs,
          message: `Connected to "${meta.properties?.title ?? cfg.sheetId}" (tabs: ${tabs.join(', ') || cfg.sheetTab}).`,
        };
      } catch (err) {
        return {
          ok: false,
          provider: cfg.provider,
          message: err instanceof Error ? err.message : 'Google Sheets test failed',
        };
      }
    }

    if (!this.msExcel.hasCredentials()) {
      return {
        ok: false,
        provider: cfg.provider,
        message:
          'Set MS365_TENANT_ID, MS365_CLIENT_ID, MS365_CLIENT_SECRET, MS365_DRIVE_ID, MS365_ITEM_ID in apps/api/.env.',
      };
    }

    try {
      const result = await this.msExcel.listWorkbookTables();
      if (!result.ok) {
        return {
          ok: false,
          provider: cfg.provider,
          message: `Microsoft Graph API returned HTTP ${result.status}.`,
        };
      }
      return {
        ok: true,
        provider: cfg.provider,
        message: `Connected to Microsoft 365 Workbook (tables: ${result.tables.join(', ') || cfg.ms365TableName}).`,
      };
    } catch (err) {
      return {
        ok: false,
        provider: cfg.provider,
        message: err instanceof Error ? err.message : 'Microsoft Graph test failed',
      };
    }
  }

  async retryUnsyncedLeads() {
    await this.writeLocalWorkbookSnapshot().catch(() => undefined);
    const cfg = await this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured) {
      return {
        queued: 0,
        cloudConfigured: false,
        message:
          'Local Excel workbook refreshed. Configure Google Sheets or Microsoft 365 credentials in .env to push to cloud.',
      };
    }

    const rows = await this.prisma.lead.findMany({
      where: { sheetSyncStatus: { in: ['PENDING', 'RETRYING', 'FAILED', 'SKIPPED_UNCONFIGURED'] } },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
      take: 100,
    });
    for (const row of rows) await this.syncWithRetries(row.id, 0);

    return {
      queued: rows.length,
      cloudConfigured: true,
      message: `Processed ${rows.length} unsynced leads into ${cfg.provider === 'GOOGLE_SHEETS' ? 'Google Sheets' : 'Microsoft 365 Excel'}.`,
    };
  }

  async rebuildSpreadsheet() {
    await this.writeLocalWorkbookSnapshot();
    const cfg = await this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured || cfg.provider !== 'GOOGLE_SHEETS') {
      return {
        rebuilt: false,
        rows: await this.prisma.lead.count(),
        message:
          'Local Excel workbook exports/agahani-leads.xlsx rebuilt from PostgreSQL. Connect Google Sheets credentials to rebuild Google Sheet.',
      };
    }

    const sa = this.parseGoogleServiceAccount()!;
    const token = await this.googleSheets.getAccessToken(sa);
    const sheetId = cfg.sheetId!;
    const leads = await this.prisma.lead.findMany({ orderBy: { createdAt: 'asc' } });
    await this.googleSheets.replaceAllRows(
      sheetId,
      cfg.sheetTab,
      leads.map((l) => toLeadSheetRow(l)),
      token,
    );

    await Promise.all(
      leads.map((lead, idx) =>
        this.prisma.lead.update({
          where: { id: lead.id },
          data: { sheetSyncStatus: 'SYNCED', sheetRowNumber: idx + 2, sheetSyncError: null },
        }),
      ),
    );

    await this.googleSheets.applyFormatting(sheetId, cfg.sheetTab, token).catch((err) => {
      this.logger.warn(
        `Google Sheet visual formatting skipped: ${err instanceof Error ? err.message : 'error'}`,
      );
    });

    return {
      rebuilt: true,
      rows: leads.length,
      sheetWebUrl: cfg.sheetWebUrl,
      message: `Rebuilt & colour-formatted ${leads.length} lead rows into Google Sheets.`,
    };
  }

  async formatConnectedSpreadsheet() {
    await this.writeLocalWorkbookSnapshot();
    const cfg = await this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured || cfg.provider !== 'GOOGLE_SHEETS') {
      return {
        formatted: false,
        provider: cfg.provider,
        message:
          'Colour bands applied to local Excel workbook (exports/agahani-leads.xlsx). Connect Google Sheets credentials to apply live styling in Google Sheets.',
      };
    }

    const sa = this.parseGoogleServiceAccount()!;
    const token = await this.googleSheets.getAccessToken(sa);
    await this.googleSheets.applyFormatting(cfg.sheetId!, cfg.sheetTab, token);
    return {
      formatted: true,
      provider: cfg.provider,
      sheetWebUrl: cfg.sheetWebUrl,
      message: `Applied Agahani column colour pattern & status badges to "${cfg.sheetTab}" in Google Sheets.`,
    };
  }

  async buildLeadsWorkbookBuffer(): Promise<Buffer> {
    const [leads, zones] = await Promise.all([
      this.prisma.lead.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.deliveryZone.findMany({ orderBy: [{ status: 'asc' }, { pincode: 'asc' }] }),
    ]);
    return buildLeadsXlsxBuffer(leads, zones);
  }

  async writeLocalWorkbookSnapshot(): Promise<void> {
    const cfg = await this.resolveEffectiveConfig();
    if (!cfg.autoSnapshotXlsx) return;
    if (this.snapshotPromise) {
      this.snapshotDirty = true;
      return this.snapshotPromise;
    }

    this.snapshotPromise = (async () => {
      try {
        do {
          this.snapshotDirty = false;
          const buf = await this.buildLeadsWorkbookBuffer();
          writeFileSync(this.localLeadsWorkbookPath(), buf);
        } while (this.snapshotDirty);
      } catch (err) {
        this.logger.warn(
          `Local .xlsx snapshot skipped: ${err instanceof Error ? err.message : 'write error'}`,
        );
      } finally {
        this.snapshotPromise = null;
      }
    })();

    return this.snapshotPromise;
  }

  @Cron('0 2 * * *', { name: 'lead-sheet-reconcile', timeZone: 'Asia/Kolkata' })
  async reconcilePendingLeads() {
    await withJobLock(this.prisma, 'cron:lead-sheet-reconcile', this.logger, async () => {
      await this.writeLocalWorkbookSnapshot().catch(() => undefined);
      const cfg = await this.resolveEffectiveConfig();
      if (!cfg.cloudConfigured) return;

      const unsynced = await this.prisma.lead.findMany({
        where: { sheetSyncStatus: { in: ['PENDING', 'RETRYING'] } },
        select: { id: true },
        take: 50,
      });
      for (const row of unsynced) {
        await this.syncWithRetries(row.id, 0);
      }
    });
  }
}
