import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../core/config/env';

/** HTTP client for Microsoft 365 Excel Online tables via Microsoft Graph API. */
@Injectable()
export class MsExcelClient {
  constructor(private readonly config: ConfigService<Env, true>) {}

  hasCredentials(): boolean {
    return Boolean(
      this.config.get('MS365_TENANT_ID', { infer: true }) &&
      this.config.get('MS365_CLIENT_ID', { infer: true }) &&
      this.config.get('MS365_CLIENT_SECRET', { infer: true }) &&
      this.config.get('MS365_DRIVE_ID', { infer: true }) &&
      this.config.get('MS365_ITEM_ID', { infer: true }),
    );
  }

  async getAccessToken(): Promise<string> {
    const tenantId = this.config.get('MS365_TENANT_ID', { infer: true })!;
    const clientId = this.config.get('MS365_CLIENT_ID', { infer: true })!;
    const clientSecret = this.config.get('MS365_CLIENT_SECRET', { infer: true })!;
    const res = await fetch(
      `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'https://graph.microsoft.com/.default',
          grant_type: 'client_credentials',
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`Microsoft OAuth ${res.status}`);
    const data = (await res.json()) as { access_token: string };
    return data.access_token;
  }

  async addTableRow(tableName: string, row: string[]): Promise<number | null> {
    const token = await this.getAccessToken();
    const driveId = this.config.get('MS365_DRIVE_ID', { infer: true })!;
    const itemId = this.config.get('MS365_ITEM_ID', { infer: true })!;
    const url = `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/workbook/tables/${encodeURIComponent(tableName)}/rows/add`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [row] }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`MS Graph Excel ${res.status}: ${text.slice(0, 200)}`);
    }
    const payload = (await res.json()) as { index?: number };
    return typeof payload.index === 'number' ? payload.index + 2 : null;
  }

  async listWorkbookTables(): Promise<{ ok: boolean; tables: string[]; status: number }> {
    const token = await this.getAccessToken();
    const driveId = this.config.get('MS365_DRIVE_ID', { infer: true })!;
    const itemId = this.config.get('MS365_ITEM_ID', { infer: true })!;
    const res = await fetch(
      `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}/workbook/tables`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) },
    );
    if (!res.ok) return { ok: false, tables: [], status: res.status };
    const data = (await res.json()) as { value?: { name?: string }[] };
    const tables = (data.value ?? []).map((t) => t.name).filter((n): n is string => Boolean(n));
    return { ok: true, tables, status: res.status };
  }
}
