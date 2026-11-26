import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { createSign } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Lead } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { withAdvisoryLock } from '../../common/utils/advisory-lock';
import { buildXlsxWorkbook, type XlsxCell } from '../../common/utils/xlsx';

const DANGEROUS_CELL_PREFIX = /^[=+\-@]/;

export type SpreadsheetProvider = 'GOOGLE_SHEETS' | 'MICROSOFT_365' | 'LOCAL_XLSX';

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

export const SHEET_HEADERS = [
  'Lead ID',
  'Submitted at (IST)',
  'Source',
  'Name',
  'Mobile',
  'Email',
  'Location (Pincode, City, State, Locality)',
  'GPS',
  'Serviceable',
  'Products & monthly quantities',
  'Frequency & Note',
  'Consents',
  'UTM Tags',
  'Status & Last updated',
] as const;

/** Column colour group mapping (0=Slate, 1=White, 2=Sage, 3=Haldi Cream, 4=Lavender Mist, 5=Sandstone). */
export const SHEET_COLUMN_BANDS = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5] as const;

const GSHEET_BAND_COLORS: { red: number; green: number; blue: number }[] = [
  { red: 0.953, green: 0.965, blue: 0.980 }, // #F3F6FA Slate
  { red: 1.000, green: 1.000, blue: 1.000 }, // #FFFFFF Crisp White
  { red: 0.937, green: 0.969, blue: 0.945 }, // #EFF7F1 Sage Mint
  { red: 0.992, green: 0.973, blue: 0.922 }, // #FDF8EB Haldi Cream
  { red: 0.957, green: 0.953, blue: 0.980 }, // #F4F3FA Lavender Mist
  { red: 0.973, green: 0.957, blue: 0.933 }, // #F8F4EE Warm Sandstone
];

/** Builds Google Sheets API v4 `spreadsheets.batchUpdate` requests for Agahani column colour bands & conditional pills. */
export function buildGoogleSheetFormatRequests(
  numericSheetId: number,
  existingConditionalCount = 0,
  existingColumnCount = 14,
) {
  const borderThin = { style: 'SOLID', color: { red: 0.902, green: 0.878, blue: 0.835 } };
  const borderGold = { style: 'SOLID_MEDIUM', color: { red: 0.851, green: 0.541, blue: 0.106 } };
  const requests: Record<string, unknown>[] = [];

  if (existingColumnCount < 14) {
    requests.push({
      appendDimension: {
        sheetId: numericSheetId,
        dimension: 'COLUMNS',
        length: 14 - existingColumnCount,
      },
    });
  }

  for (let i = existingConditionalCount - 1; i >= 0; i--) {
    requests.push({ deleteConditionalFormatRule: { sheetId: numericSheetId, index: i } });
  }

  // Freeze header row 1 & set comfortable row height
  requests.push({
    updateSheetProperties: {
      properties: { sheetId: numericSheetId, gridProperties: { frozenRowCount: 1 } },
      fields: 'gridProperties.frozenRowCount',
    },
  });
  requests.push({
    updateDimensionProperties: {
      range: { sheetId: numericSheetId, dimension: 'ROWS', startIndex: 0, endIndex: 1 },
      properties: { pixelSize: 36 },
      fields: 'pixelSize',
    },
  });

  // Navy header row with Haldi gold bottom accent border
  requests.push({
    repeatCell: {
      range: { sheetId: numericSheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: 14 },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.094, green: 0.188, blue: 0.298 }, // #18304C
          horizontalAlignment: 'LEFT',
          verticalAlignment: 'MIDDLE',
          wrapStrategy: 'WRAP',
          textFormat: { bold: true, fontSize: 10, foregroundColor: { red: 0.980, green: 0.969, blue: 0.949 } },
          borders: { bottom: borderGold, right: { style: 'SOLID', color: { red: 0.169, green: 0.275, blue: 0.400 } } },
        },
      },
      fields: 'userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,wrapStrategy,textFormat,borders)',
    },
  });

  // Group contiguous columns sharing the same band index (omitting endRowIndex avoids 1,000-row grid limits)
  let startCol = 0;
  while (startCol < SHEET_COLUMN_BANDS.length) {
    const band = SHEET_COLUMN_BANDS[startCol]!;
    let endCol = startCol + 1;
    while (endCol < SHEET_COLUMN_BANDS.length && SHEET_COLUMN_BANDS[endCol] === band) endCol++;
    requests.push({
      repeatCell: {
        range: {
          sheetId: numericSheetId,
          startRowIndex: 1,
          startColumnIndex: startCol,
          endColumnIndex: endCol,
        },
        cell: {
          userEnteredFormat: {
            backgroundColor: GSHEET_BAND_COLORS[band],
            verticalAlignment: 'MIDDLE',
            wrapStrategy: 'WRAP',
            textFormat: {
              bold: startCol === 0,
              fontSize: 10,
              foregroundColor: startCol === 0
                ? { red: 0.094, green: 0.188, blue: 0.298 }
                : { red: 0.118, green: 0.110, blue: 0.102 },
            },
            borders: { left: borderThin, right: borderThin, bottom: borderThin },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,verticalAlignment,wrapStrategy,textFormat,borders)',
      },
    });
    startCol = endCol;
  }

  // Conditional status badges on Column I (index 8: Serviceable) and Column N (index 13: Status)
  const addRule = (
    colIndex: number,
    type: 'TEXT_EQ' | 'TEXT_CONTAINS',
    value: string,
    bg: { red: number; green: number; blue: number },
    fg: { red: number; green: number; blue: number },
  ) => {
    requests.push({
      addConditionalFormatRule: {
        index: 0,
        rule: {
          ranges: [{ sheetId: numericSheetId, startRowIndex: 1, startColumnIndex: colIndex, endColumnIndex: colIndex + 1 }],
          booleanRule: {
            condition: { type, values: [{ userEnteredValue: value }] },
            format: { backgroundColor: bg, textFormat: { bold: true, foregroundColor: fg } },
          },
        },
      },
    });
  };

  addRule(8, 'TEXT_EQ', 'Yes', { red: 0.863, green: 0.949, blue: 0.886 }, { red: 0.118, green: 0.357, blue: 0.192 });
  addRule(8, 'TEXT_EQ', 'No', { red: 0.996, green: 0.941, blue: 0.835 }, { red: 0.545, green: 0.322, blue: 0.000 });
  addRule(13, 'TEXT_CONTAINS', 'CONVERTED', { red: 0.863, green: 0.949, blue: 0.886 }, { red: 0.118, green: 0.357, blue: 0.192 });
  addRule(13, 'TEXT_CONTAINS', 'WAITLISTED', { red: 0.996, green: 0.941, blue: 0.835 }, { red: 0.545, green: 0.322, blue: 0.000 });
  addRule(13, 'TEXT_CONTAINS', 'NEW', { red: 0.886, green: 0.925, blue: 0.980 }, { red: 0.094, green: 0.188, blue: 0.298 });
  addRule(13, 'TEXT_CONTAINS', 'LOST', { red: 0.984, green: 0.894, blue: 0.878 }, { red: 0.600, green: 0.169, blue: 0.125 });

  requests.push({
    setBasicFilter: {
      filter: { range: { sheetId: numericSheetId, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: 14 } },
    },
  });
  requests.push({
    autoResizeDimensions: {
      dimensions: { sheetId: numericSheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 14 },
    },
  });

  return requests;
}

/** Prefix formula-like prefixes with an apostrophe per Section 10 security rules. */
export function sanitizeSheetCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  return DANGEROUS_CELL_PREFIX.test(str) ? `'${str}` : str;
}

/** Extracts a Google Spreadsheet ID from either a full URL or bare spreadsheet ID. */
export function extractGoogleSheetId(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  return /^[a-zA-Z0-9-_]{12,}$/.test(trimmed) ? trimmed : undefined;
}

interface GoogleServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

/**
 * Multi-provider spreadsheet synchronization pipeline:
 * - Option A: Google Sheets API v4 (append, in-place row update, DPDP blanking, full rebuild)
 * - Option B: Microsoft 365 Excel Online via Microsoft Graph API (`workbook/tables/.../rows/add`)
 * - Option C: Always-available multi-sheet OOXML `.xlsx` local workbook + HTTP download (`GET /leads/export.xlsx`)
 * Database remains the single source of truth; browser clients never talk to external spreadsheet APIs directly.
 */
@Injectable()
export class LeadSyncService {
  private readonly logger = new Logger(LeadSyncService.name);
  private readonly backoffMs = [2_000, 10_000, 30_000, 120_000, 300_000];
  private snapshotPromise: Promise<void> | null = null;
  private snapshotDirty = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private exportsDir(): string {
    const dir = resolve(process.cwd(), 'exports');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    return dir;
  }

  private configFilePath(): string {
    return resolve(this.exportsDir(), 'sheet-config.json');
  }

  private localLeadsWorkbookPath(): string {
    return resolve(this.exportsDir(), 'agahani-leads.xlsx');
  }

  private readRuntimeConfig(): StoredSheetConfig {
    try {
      const p = this.configFilePath();
      if (!existsSync(p)) return {};
      return JSON.parse(readFileSync(p, 'utf8')) as StoredSheetConfig;
    } catch {
      return {};
    }
  }

  private parseGoogleServiceAccount(): GoogleServiceAccount | null {
    const raw = this.config.get<string>('GOOGLE_SERVICE_ACCOUNT_JSON');
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as GoogleServiceAccount;
      if (parsed.client_email && parsed.private_key) return parsed;
      return null;
    } catch {
      return null;
    }
  }

  private hasMs365Credentials(): boolean {
    return Boolean(
      this.config.get<string>('MS365_TENANT_ID') &&
        this.config.get<string>('MS365_CLIENT_ID') &&
        this.config.get<string>('MS365_CLIENT_SECRET') &&
        this.config.get<string>('MS365_DRIVE_ID') &&
        this.config.get<string>('MS365_ITEM_ID'),
    );
  }

  private resolveEffectiveConfig() {
    const runtime = this.readRuntimeConfig();
    const googleSa = this.parseGoogleServiceAccount();
    const ms365CredsOk = this.hasMs365Credentials();

    const envSheetId = this.config.get<string>('LEADS_SHEET_ID');
    const envSheetUrl = this.config.get<string>('LEADS_SHEET_URL');
    const sheetId = runtime.sheetId || extractGoogleSheetId(runtime.sheetUrl) || extractGoogleSheetId(envSheetId) || extractGoogleSheetId(envSheetUrl);
    const sheetTab = runtime.sheetTab || this.config.get<string>('LEADS_SHEET_TAB') || 'Leads';
    const ms365TableName = runtime.ms365TableName || this.config.get<string>('MS365_TABLE_NAME') || 'AgahaniLeads';
    const ms365WebUrl = this.config.get<string>('MS365_WORKBOOK_WEB_URL');

    const defaultProvider: SpreadsheetProvider =
      googleSa && sheetId ? 'GOOGLE_SHEETS' : ms365CredsOk ? 'MICROSOFT_365' : 'LOCAL_XLSX';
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

    const sheetWebUrl =
      provider === 'MICROSOFT_365' ? msWebUrl : googleWebUrl || msWebUrl;

    const googleReady = Boolean(googleSa && sheetId);
    const ms365Ready = ms365CredsOk;
    const cloudConfigured = provider === 'GOOGLE_SHEETS' ? googleReady : provider === 'MICROSOFT_365' ? ms365Ready : false;

    const autoSnapshotXlsx =
      runtime.autoSnapshotXlsx ?? this.config.get<boolean>('LEADS_AUTO_SNAPSHOT_XLSX') ?? true;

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
    const cfg = this.resolveEffectiveConfig();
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
    const current = this.readRuntimeConfig();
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
      ...(input.ms365TableName !== undefined && { ms365TableName: input.ms365TableName.trim() || 'AgahaniLeads' }),
      ...(input.autoSnapshotXlsx !== undefined && { autoSnapshotXlsx: input.autoSnapshotXlsx }),
      updatedAt: new Date().toISOString(),
      updatedBy: actorName,
    };
    writeFileSync(this.configFilePath(), JSON.stringify(next, null, 2), 'utf8');
    await this.writeLocalWorkbookSnapshot().catch(() => undefined);
    return this.getSyncStatus();
  }

  enqueueLeadSync(leadId: string) {
    setTimeout(() => {
      void this.syncWithRetries(leadId, 0);
      void this.writeLocalWorkbookSnapshot().catch(() => undefined);
    }, 50);
  }

  enqueueLeadUpdate(leadId: string) {
    setTimeout(() => {
      void this.syncLeadUpdate(leadId);
      void this.writeLocalWorkbookSnapshot().catch(() => undefined);
    }, 50);
  }

  enqueueLeadErase(code: string, sheetRowNumber: number | null) {
    setTimeout(() => {
      void this.syncLeadErase(code, sheetRowNumber);
      void this.writeLocalWorkbookSnapshot().catch(() => undefined);
    }, 50);
  }

  async syncLeadUpdate(leadId: string): Promise<void> {
    const cfg = this.resolveEffectiveConfig();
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
      const token = await this.getGoogleAccessToken(sa);
      const tabPrefix = this.tabPrefix(cfg.sheetTab);
      const range = `${tabPrefix}A${lead.sheetRowNumber}:N${lead.sheetRowNumber}`;
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.sheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ values: [this.toSheetRow(lead)] }),
          signal: AbortSignal.timeout(10_000),
        },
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
        .update({ where: { id: lead.id }, data: { sheetSyncStatus: 'FAILED', sheetSyncError: msg.slice(0, 400) } })
        .catch(() => undefined);
    }
  }

  async syncLeadErase(code: string, sheetRowNumber: number | null): Promise<void> {
    const cfg = this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured || cfg.provider !== 'GOOGLE_SHEETS' || !sheetRowNumber || !cfg.sheetId) return;
    const sa = this.parseGoogleServiceAccount();
    if (!sa) return;

    try {
      const token = await this.getGoogleAccessToken(sa);
      const tabPrefix = this.tabPrefix(cfg.sheetTab);
      const range = `${tabPrefix}A${sheetRowNumber}:N${sheetRowNumber}`;
      const erasedRow = [code, '[ERASED ON DPDP REQUEST]', '', '', '', '', '', '', '', '', '', '', '', new Date().toISOString()];
      const res = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.sheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ values: [erasedRow] }),
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        this.logger.warn(`Sheet DPDP erasure blanking for ${code} returned HTTP ${res.status}: ${text.slice(0, 120)}`);
      }
    } catch (err) {
      this.logger.warn(`Sheet DPDP erasure blanking for ${code} failed: ${err instanceof Error ? err.message : 'error'}`);
    }
  }

  private tabPrefix(tab: string): string {
    const clean = tab.trim().replace(/'/g, '');
    return clean ? `'${clean}'!` : '';
  }

  private async syncWithRetries(leadId: string, attempt: number): Promise<void> {
    const cfg = this.resolveEffectiveConfig();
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
        rowNumber = await this.pushToMs365Excel(lead, cfg.ms365TableName);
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
          void this.syncWithRetries(leadId, nextAttempt);
        }, this.backoffMs[attempt]);
      } else {
        this.logger.error(`Lead ${lead.code} failed sheet sync after ${nextAttempt} attempts: ${msg}`);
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

  private async pushToGoogleSheet(lead: Lead, sheetId: string, sheetTab: string): Promise<number | null> {
    const sa = this.parseGoogleServiceAccount();
    if (!sa) throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON missing or invalid');
    const accessToken = await this.getGoogleAccessToken(sa);
    const row = this.toSheetRow(lead);
    const tabPrefix = this.tabPrefix(sheetTab);

    if (lead.sheetRowNumber) {
      const range = `${tabPrefix}A${lead.sheetRowNumber}:N${lead.sheetRowNumber}`;
      const putRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ values: [row] }),
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (putRes.ok) return lead.sheetRowNumber;
    }

    // Ensure a brand-new sheet has Row 1 headers + column colours before inserting data rows
    await this.ensureGoogleHeaderRow(sheetId, sheetTab, accessToken);

    const appendRange = `${tabPrefix}A1`;
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [row] }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Sheets API ${res.status}: ${text.slice(0, 200)}`);
    }

    const payload = (await res.json()) as { updates?: { updatedRange?: string } };
    const rangeMatch = payload.updates?.updatedRange?.match(/!A(\d+)/);
    return rangeMatch ? Number(rangeMatch[1]) : null;
  }

  private async pushToMs365Excel(lead: Lead, tableName: string): Promise<number | null> {
    const token = await this.getMs365AccessToken();
    const driveId = this.config.get<string>('MS365_DRIVE_ID')!;
    const itemId = this.config.get<string>('MS365_ITEM_ID')!;
    const url = `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/workbook/tables/${encodeURIComponent(tableName)}/rows/add`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [this.toSheetRow(lead)] }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`MS Graph Excel ${res.status}: ${text.slice(0, 200)}`);
    }
    const payload = (await res.json()) as { index?: number };
    return typeof payload.index === 'number' ? payload.index + 2 : null;
  }

  async testConnection() {
    const cfg = this.resolveEffectiveConfig();
    if (cfg.provider === 'LOCAL_XLSX') {
      await this.writeLocalWorkbookSnapshot();
      return {
        ok: true,
        provider: cfg.provider,
        message: 'Local multi-sheet .xlsx workbook updated at exports/agahani-leads.xlsx (no cloud spreadsheet credentials set yet).',
      };
    }

    if (cfg.provider === 'GOOGLE_SHEETS') {
      const sa = this.parseGoogleServiceAccount();
      if (!sa) {
        return {
          ok: false,
          provider: cfg.provider,
          message: 'GOOGLE_SERVICE_ACCOUNT_JSON is not set in apps/api/.env.',
        };
      }
      if (!cfg.sheetId) {
        return {
          ok: false,
          provider: cfg.provider,
          message: 'Paste your Google Sheet URL or ID in Spreadsheet Configuration above.',
        };
      }
      try {
        const token = await this.getGoogleAccessToken(sa);
        const res = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.sheetId)}?fields=properties.title,sheets.properties.title`,
          { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) },
        );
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

    if (!this.hasMs365Credentials()) {
      return {
        ok: false,
        provider: cfg.provider,
        message: 'Set MS365_TENANT_ID, MS365_CLIENT_ID, MS365_CLIENT_SECRET, MS365_DRIVE_ID, MS365_ITEM_ID in apps/api/.env.',
      };
    }

    try {
      const token = await this.getMs365AccessToken();
      const driveId = this.config.get<string>('MS365_DRIVE_ID')!;
      const itemId = this.config.get<string>('MS365_ITEM_ID')!;
      const res = await fetch(
        `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/workbook/tables`,
        { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) },
      );
      if (!res.ok) {
        return { ok: false, provider: cfg.provider, message: `Microsoft Graph API returned HTTP ${res.status}.` };
      }
      const data = (await res.json()) as { value?: { name?: string }[] };
      const tables = (data.value ?? []).map((t) => t.name).filter(Boolean);
      return {
        ok: true,
        provider: cfg.provider,
        message: `Connected to Microsoft 365 Workbook (tables: ${tables.join(', ') || cfg.ms365TableName}).`,
      };
    } catch (err) {
      return { ok: false, provider: cfg.provider, message: err instanceof Error ? err.message : 'Microsoft Graph test failed' };
    }
  }

  async retryUnsyncedLeads() {
    await this.writeLocalWorkbookSnapshot().catch(() => undefined);
    const cfg = this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured) {
      return {
        queued: 0,
        cloudConfigured: false,
        message: 'Local Excel workbook refreshed. Configure Google Sheets or Microsoft 365 credentials in .env to push to cloud.',
      };
    }

    const rows = await this.prisma.lead.findMany({
      where: { sheetSyncStatus: { in: ['PENDING', 'RETRYING', 'FAILED', 'SKIPPED_UNCONFIGURED'] } },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
      take: 100,
    });

    for (const row of rows) {
      await this.syncWithRetries(row.id, 0);
    }

    return {
      queued: rows.length,
      cloudConfigured: true,
      message: `Processed ${rows.length} unsynced leads into ${cfg.provider === 'GOOGLE_SHEETS' ? 'Google Sheets' : 'Microsoft 365 Excel'}.`,
    };
  }

  async rebuildSpreadsheet() {
    await this.writeLocalWorkbookSnapshot();
    const cfg = this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured || cfg.provider !== 'GOOGLE_SHEETS') {
      return {
        rebuilt: false,
        rows: await this.prisma.lead.count(),
        message: 'Local Excel workbook exports/agahani-leads.xlsx rebuilt from PostgreSQL. Connect Google Sheets credentials to rebuild Google Sheet.',
      };
    }

    const sa = this.parseGoogleServiceAccount()!;
    const token = await this.getGoogleAccessToken(sa);
    const sheetId = cfg.sheetId!;
    const tabPrefix = this.tabPrefix(cfg.sheetTab);

    const leads = await this.prisma.lead.findMany({ orderBy: { createdAt: 'asc' } });
    const values = [[...SHEET_HEADERS], ...leads.map((l) => this.toSheetRow(l))];

    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${tabPrefix}A1:N`)}:clear`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10_000),
      },
    );

    const putRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${tabPrefix}A1`)}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!putRes.ok) {
      const text = await putRes.text().catch(() => '');
      throw new Error(`Google Sheets rebuild failed ${putRes.status}: ${text.slice(0, 180)}`);
    }

    await Promise.all(
      leads.map((lead, idx) =>
        this.prisma.lead.update({
          where: { id: lead.id },
          data: { sheetSyncStatus: 'SYNCED', sheetRowNumber: idx + 2, sheetSyncError: null },
        }),
      ),
    );

    await this.applyGoogleSheetFormatting(sheetId, cfg.sheetTab, token).catch((err) => {
      this.logger.warn(`Google Sheet visual formatting skipped: ${err instanceof Error ? err.message : 'error'}`);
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
    const cfg = this.resolveEffectiveConfig();
    if (!cfg.cloudConfigured || cfg.provider !== 'GOOGLE_SHEETS') {
      return {
        formatted: false,
        provider: cfg.provider,
        message: 'Colour bands applied to local Excel workbook (exports/agahani-leads.xlsx). Connect Google Sheets credentials to apply live styling in Google Sheets.',
      };
    }

    const sa = this.parseGoogleServiceAccount()!;
    const token = await this.getGoogleAccessToken(sa);
    await this.applyGoogleSheetFormatting(cfg.sheetId!, cfg.sheetTab, token);
    return {
      formatted: true,
      provider: cfg.provider,
      sheetWebUrl: cfg.sheetWebUrl,
      message: `Applied Agahani column colour pattern & status badges to "${cfg.sheetTab}" in Google Sheets.`,
    };
  }

  private async ensureGoogleHeaderRow(sheetId: string, sheetTab: string, token: string): Promise<void> {
    const tabPrefix = this.tabPrefix(sheetTab);
    const headRange = `${tabPrefix}A1:N1`;
    const checkRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(headRange)}`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8_000) },
    ).catch(() => null);
    if (!checkRes?.ok) return;
    const body = (await checkRes.json().catch(() => ({}))) as { values?: string[][] };
    if (body.values && body.values.length > 0 && body.values[0]?.[0]) return;

    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(headRange)}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [[...SHEET_HEADERS]] }),
        signal: AbortSignal.timeout(8_000),
      },
    ).catch(() => undefined);

    await this.applyGoogleSheetFormatting(sheetId, sheetTab, token).catch(() => undefined);
  }

  private async applyGoogleSheetFormatting(sheetId: string, sheetTab: string, token: string): Promise<void> {
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}?fields=sheets(properties(sheetId,title,gridProperties.columnCount),conditionalFormats)`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) },
    );
    if (!metaRes.ok) throw new Error(`Sheets metadata ${metaRes.status}`);
    const meta = (await metaRes.json()) as {
      sheets?: {
        properties?: { sheetId?: number; title?: string; gridProperties?: { columnCount?: number } };
        conditionalFormats?: unknown[];
      }[];
    };
    const match =
      meta.sheets?.find((s) => s.properties?.title?.toLowerCase() === sheetTab.trim().toLowerCase()) ??
      meta.sheets?.[0];
    const numericId = match?.properties?.sheetId;
    if (numericId === undefined) return;

    const existingCols = match?.properties?.gridProperties?.columnCount ?? 14;
    const requests = buildGoogleSheetFormatRequests(numericId, match?.conditionalFormats?.length ?? 0, existingCols);
    const batchRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ requests }),
        signal: AbortSignal.timeout(12_000),
      },
    );
    if (!batchRes.ok) {
      const text = await batchRes.text().catch(() => '');
      throw new Error(`Sheets batchUpdate ${batchRes.status}: ${text.slice(0, 180)}`);
    }
  }

  /** Builds a multi-sheet OOXML `.xlsx` workbook for Landing Page Leads & Delivery Zones. */
  async buildLeadsWorkbookBuffer(): Promise<Buffer> {
    const [leads, zones] = await Promise.all([
      this.prisma.lead.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.deliveryZone.findMany({ orderBy: [{ status: 'asc' }, { pincode: 'asc' }] }),
    ]);

    const pincodeMap = new Map<string, { pincode: string; city: string; locality: string; total: number; serviceable: number; waitlist: number }>();
    for (const l of leads) {
      const prev = pincodeMap.get(l.pincode) ?? {
        pincode: l.pincode,
        city: l.city ?? '',
        locality: l.locality,
        total: 0,
        serviceable: 0,
        waitlist: 0,
      };
      prev.total += 1;
      if (l.serviceable) prev.serviceable += 1;
      else prev.waitlist += 1;
      pincodeMap.set(l.pincode, prev);
    }

    return buildXlsxWorkbook([
      {
        name: 'Landing Leads',
        columnBands: [...SHEET_COLUMN_BANDS, 4, 0],
        headers: [...SHEET_HEADERS, 'Sync Status', 'Cloud Row'],
        rows: leads.map((l) => [...this.toSheetRow(l), l.sheetSyncStatus, l.sheetRowNumber ?? '']),
      },
      {
        name: 'Pincode Demand',
        columnBands: [2, 2, 2, 0, 3, 5],
        headers: ['Pincode', 'City', 'Sample Locality', 'Total Leads', 'Serviceable', 'Waitlist'],
        rows: [...pincodeMap.values()]
          .sort((a, b) => b.total - a.total)
          .map((p) => [p.pincode, p.city, p.locality, p.total, p.serviceable, p.waitlist]),
      },
      {
        name: 'Delivery Zones',
        columnBands: [2, 2, 2, 2, 5, 4, 4, 3, 3],
        headers: ['Pincode', 'Locality', 'City', 'State', 'Status', 'Delivery Days', 'Order Cutoff', 'Min Order (INR)', 'Delivery Fee (INR)'],
        rows: zones.map((z) => [
          z.pincode,
          z.locality,
          z.city,
          z.state,
          z.status,
          z.deliveryDays.join(', '),
          z.orderCutoff ?? '',
          z.minimumOrderInr ? Number(z.minimumOrderInr) : '',
          z.deliveryFeeInr ? Number(z.deliveryFeeInr) : '',
        ]),
      },
    ]);
  }

  async writeLocalWorkbookSnapshot(): Promise<void> {
    const cfg = this.resolveEffectiveConfig();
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
        this.logger.warn(`Local .xlsx snapshot skipped: ${err instanceof Error ? err.message : 'write error'}`);
      } finally {
        this.snapshotPromise = null;
      }
    })();

    return this.snapshotPromise;
  }

  private toSheetRow(lead: Lead): XlsxCell[] {
    const products = Array.isArray(lead.products)
      ? (lead.products as { slug: string; monthlyQuantity?: number; unit?: string }[])
          .map((p) => (p.monthlyQuantity ? `${p.slug} ${p.monthlyQuantity} ${p.unit ?? 'kg'}` : p.slug))
          .join('; ')
      : '';
    const istTime = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(lead.createdAt);

    return [
      lead.code,
      istTime,
      lead.source,
      lead.name,
      lead.mobile,
      lead.email ?? '',
      `${lead.pincode}, ${lead.city ?? ''}, ${lead.state ?? ''}, ${lead.locality}`,
      lead.gpsLat && lead.gpsLng ? `${lead.gpsLat},${lead.gpsLng}` : '',
      lead.serviceable ? 'Yes' : 'No',
      products,
      [lead.frequency ?? '', lead.note ?? ''].filter(Boolean).join(' — '),
      `Contact: ${lead.contactConsent ? 'Yes' : 'No'} (${lead.contactConsentAt.toISOString()}); WhatsApp: ${lead.whatsappConsent ? 'Yes' : 'No'}`,
      [lead.utmSource ?? '', lead.utmMedium ?? '', lead.utmCampaign ?? ''].filter(Boolean).join(', '),
      `${lead.status} (updated ${lead.updatedAt.toISOString()})`,
    ].map((cell) => sanitizeSheetCell(cell));
  }

  private async getGoogleAccessToken(sa: GoogleServiceAccount): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claim = Buffer.from(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/spreadsheets',
        aud: sa.token_uri ?? 'https://oauth2.googleapis.com/token',
        exp: now + 3600,
        iat: now,
      }),
    ).toString('base64url');
    const unsigned = `${header}.${claim}`;
    const signer = createSign('RSA-SHA256');
    signer.update(unsigned);
    const signature = signer.sign(sa.private_key, 'base64url');
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch(sa.token_uri ?? 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Google OAuth ${res.status}`);
    const data = (await res.json()) as { access_token: string };
    return data.access_token;
  }

  private async getMs365AccessToken(): Promise<string> {
    const tenantId = this.config.get<string>('MS365_TENANT_ID')!;
    const clientId = this.config.get<string>('MS365_CLIENT_ID')!;
    const clientSecret = this.config.get<string>('MS365_CLIENT_SECRET')!;
    const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        scope: 'https://graph.microsoft.com/.default',
        grant_type: 'client_credentials',
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Microsoft OAuth ${res.status}`);
    const data = (await res.json()) as { access_token: string };
    return data.access_token;
  }

  /** Nightly check for any leads stuck in PENDING/RETRYING/FAILED plus local Excel snapshot refresh. */
  @Cron('0 2 * * *', { name: 'lead-sheet-reconcile', timeZone: 'Asia/Kolkata' })
  async reconcilePendingLeads() {
    await withAdvisoryLock(this.prisma, 'cron:lead-sheet-reconcile', this.logger, async () => {
      await this.writeLocalWorkbookSnapshot().catch(() => undefined);
      const cfg = this.resolveEffectiveConfig();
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
