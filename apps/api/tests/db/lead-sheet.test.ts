/**
 * The lead sheet settings must outlive the server, so they are in PostgreSQL and not in a file. Needs a
 * migrated database whose name contains "test" (see jobs.test.ts).
 */
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../../src/core/config/env';
import { PrismaService } from '../../src/core/database/prisma.service';
import type { GoogleSheetsClient } from '../../src/integrations/spreadsheets/google-sheets.client';
import type { MsExcelClient } from '../../src/integrations/spreadsheets/ms-excel.client';
import { LeadSyncService } from '../../src/modules/public/lead-sync.service';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://unset/unset');
if (!url.pathname.includes('test')) {
  throw new Error('Refusing to run: DATABASE_URL must name a database that contains "test"');
}
Logger.overrideLogger(false);

const env: Partial<Env> = { LEADS_SHEET_TAB: 'Leads', LEADS_AUTO_SNAPSHOT_XLSX: false };
const config = { get: (key: keyof Env) => env[key] } as unknown as ConfigService<Env, true>;
const google = {} as GoogleSheetsClient;
const excel = { hasCredentials: () => false } as unknown as MsExcelClient;
const prisma = new PrismaService();
/** A new instance knows only what is stored, like a new server. */
const service = () => new LeadSyncService(prisma, config, google, excel);

const SHEET =
  'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg/edit';

describe('lead sheet settings', () => {
  before(() => prisma.$connect());
  beforeEach(() => prisma.leadSheetSettings.deleteMany());
  after(async () => {
    await prisma.leadSheetSettings.deleteMany();
    await prisma.$disconnect();
  });

  it('uses the environment until something is saved', async () => {
    const status = await service().getSyncStatus();
    assert.equal(status.provider, 'LOCAL_XLSX');
    assert.equal(status.sheetTab, 'Leads');
    assert.equal(status.updatedAt, null);
  });

  it('keeps saved settings on another server', async () => {
    await service().saveSyncConfig({ provider: 'GOOGLE_SHEETS', sheetUrl: SHEET }, 'Asha');
    const status = await service().getSyncStatus();
    assert.equal(status.provider, 'GOOGLE_SHEETS');
    assert.equal(status.sheetId, '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg');
    assert.equal(status.sheetWebUrl, SHEET);
    assert.ok(status.updatedAt);
  });

  it('changes only what was sent, and can clear the sheet', async () => {
    await service().saveSyncConfig({ sheetUrl: SHEET, sheetTab: 'Website' }, 'Asha');
    await service().saveSyncConfig({ sheetUrl: '' }, 'Asha');
    const status = await service().getSyncStatus();
    assert.equal(status.sheetTab, 'Website');
    assert.equal(status.sheetId, null);
    assert.equal(await prisma.leadSheetSettings.count(), 1);
  });
});
