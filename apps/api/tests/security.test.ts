import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { ExecutionContext } from '@nestjs/common';
import { CryptoService } from '../src/core/security/crypto.service';
import { parseCsvRows } from '../src/core/utils/csv';
import { buildXlsxWorkbook, sanitizeExcelString } from '../src/core/utils/xlsx';
import {
  extractGoogleSheetId,
  sanitizeSheetCell,
} from '../src/integrations/spreadsheets/leads-workbook.builder';
import { buildGoogleSheetFormatRequests } from '../src/integrations/spreadsheets/google-sheets.client';
import { buildResilientDatabaseUrl, isTransientDbError } from '../src/core/database/prisma.service';
import { OriginGuard } from '../src/core/security/guards/origin.guard';
import type { Env } from '../src/core/config/env';

function mockConfig(values: Partial<Env>): ConfigService<Env, true> {
  return {
    get: (key: keyof Env) => values[key],
  } as unknown as ConfigService<Env, true>;
}

describe('@agahani/api security & CSV hardening', () => {
  it('supports v1 -> v2 AES-256-GCM keyring rotation with zero downtime', () => {
    const keyV1 = Buffer.alloc(32, 1).toString('base64');
    const keyV2 = Buffer.alloc(32, 2).toString('base64');

    const svcV1Only = new CryptoService(
      mockConfig({ FIELD_ENCRYPTION_KEY: keyV1, OTP_PEPPER: 'test-pepper-123456' }),
    );
    const oldCipher = svcV1Only.encrypt('30941020001234');
    assert.ok(oldCipher.startsWith('v1.'));
    assert.equal(svcV1Only.needsReencryption(oldCipher), false);

    const svcRotated = new CryptoService(
      mockConfig({
        FIELD_ENCRYPTION_KEY: keyV1,
        FIELD_ENCRYPTION_KEY_V2: keyV2,
        OTP_PEPPER: 'test-pepper-123456',
      }),
    );
    assert.equal(svcRotated.decrypt(oldCipher), '30941020001234');
    assert.equal(svcRotated.needsReencryption(oldCipher), true);

    const newCipher = svcRotated.encrypt('30941020001234');
    assert.ok(newCipher.startsWith('v2.'));
    assert.equal(svcRotated.decrypt(newCipher), '30941020001234');
    assert.equal(svcRotated.needsReencryption(newCipher), false);
  });

  it('sanitizes formula-like Google Sheet cells against formula injection', () => {
    assert.equal(sanitizeSheetCell('=IMPORTXML("http://evil")'), '\'=IMPORTXML("http://evil")');
    assert.equal(sanitizeSheetCell('+919876543210'), "'+919876543210");
    assert.equal(sanitizeSheetCell('-50'), "'-50");
    assert.equal(sanitizeSheetCell('@SUM(A1)'), "'@SUM(A1)");
    assert.equal(sanitizeSheetCell('Kadma, Jamshedpur'), 'Kadma, Jamshedpur');
  });

  it('parses RFC-4180 CSV with BOM strip, quoted commas, and Hindi helper row skip', () => {
    const raw =
      '\uFEFFfirstName,village,district\r\n' +
      'पहला नाम (अनिवार्य),गाँव (अनिवार्य),ज़िला (अनिवार्य)\r\n' +
      '"Sunita, Devi",Chinia,Garhwa\r\n';
    const parsed = parseCsvRows(raw);
    assert.deepEqual(parsed.headers, ['firstName', 'village', 'district']);
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0]?.values.firstName, 'Sunita, Devi');
    assert.equal(parsed.rows[0]?.values.district, 'Garhwa');
  });

  it('enforces CORS_ORIGINS Origin header validation on state-changing requests', () => {
    const guard = new OriginGuard(
      mockConfig({ CORS_ORIGINS: 'https://app.agahani.in,https://agahani.in' }),
    );

    const makeCtx = (method: string, origin?: string) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({ method, headers: origin ? { origin } : {} }),
        }),
      }) as unknown as ExecutionContext;

    assert.equal(guard.canActivate(makeCtx('GET', 'https://evil.example')), true);
    assert.equal(guard.canActivate(makeCtx('POST')), true);
    assert.equal(guard.canActivate(makeCtx('POST', 'https://app.agahani.in')), true);
    assert.throws(
      () => guard.canActivate(makeCtx('POST', 'https://evil.example')),
      ForbiddenException,
    );
  });

  it('fairness guardrail: farmer loyalty & support scoring code never reads gender, socialCategory, or religion', () => {
    const scoringSrc = readFileSync(
      join(__dirname, '../../../packages/shared/src/constants/scoring.ts'),
      'utf8',
    );
    const insightsSrc = readFileSync(
      join(__dirname, '../src/modules/insights/insights.service.ts'),
      'utf8',
    );
    for (const protectedAttr of [
      'farmer.gender',
      'farmer.socialCategory',
      'socialCategory',
      'religion',
    ]) {
      assert.equal(
        scoringSrc.includes(protectedAttr) && !scoringSrc.includes('ABSENT'),
        false,
        `scoring.ts must not read ${protectedAttr}`,
      );
      assert.equal(
        insightsSrc.includes(protectedAttr),
        false,
        `insights.service.ts must not read ${protectedAttr}`,
      );
    }
  });

  it('builds a valid multi-sheet OOXML .xlsx workbook with formula-injection protection', () => {
    assert.equal(sanitizeExcelString('=CMD()'), "'=CMD()");
    assert.equal(sanitizeExcelString('+919876543210'), "'+919876543210");

    const buf = buildXlsxWorkbook([
      {
        name: 'Leads & Web',
        headers: ['Lead ID', 'Name', 'Monthly Kg'],
        rows: [
          ['LD-001', '=HYPERLINK("http://evil")', 10],
          ['LD-002', 'Asha Devi', 5.5],
        ],
      },
      {
        name: 'Delivery Zones',
        headers: ['Pincode', 'Status'],
        rows: [['831011', 'LIVE']],
      },
    ]);

    assert.equal(buf.subarray(0, 4).toString('hex'), '504b0304'); // PKZIP header

    // Walk local ZIP entries and verify workbook.xml and sheet1.xml XML payloads
    const files: Record<string, string> = {};
    let pos = 0;
    while (pos + 30 <= buf.length && buf.readUInt32LE(pos) === 0x04034b50) {
      const compSize = buf.readUInt32LE(pos + 18);
      const nameLen = buf.readUInt16LE(pos + 26);
      const extraLen = buf.readUInt16LE(pos + 28);
      const name = buf.subarray(pos + 30, pos + 30 + nameLen).toString('utf8');
      const dataStart = pos + 30 + nameLen + extraLen;
      const compressed = buf.subarray(dataStart, dataStart + compSize);
      files[name] = inflateRawSync(compressed).toString('utf8');
      pos = dataStart + compSize;
    }

    assert.ok(files['xl/workbook.xml']?.includes('Leads &amp; Web'));
    assert.ok(files['xl/workbook.xml']?.includes('Delivery Zones'));
    assert.ok(files['xl/worksheets/sheet1.xml']?.includes('&apos;=HYPERLINK'));
    assert.ok(files['xl/worksheets/sheet1.xml']?.includes('Asha Devi'));
    assert.ok(files['xl/worksheets/sheet2.xml']?.includes('831011'));
    // Verify Agahani column colour bands, dimension, cellStyles & navy/haldi header styles
    assert.ok(files['xl/styles.xml']?.includes('FF18304C'));
    assert.ok(files['xl/styles.xml']?.includes('FFD98A1B'));
    assert.ok(files['xl/styles.xml']?.includes('FFEFF7F1'));
    assert.ok(files['xl/styles.xml']?.includes('FFFDF8EB'));
    assert.ok(files['xl/styles.xml']?.includes('<cellStyles count="1">'));
    assert.ok(files['xl/worksheets/sheet1.xml']?.includes('<dimension ref="A1:C3"/>'));
  });

  it('builds Google Sheets batchUpdate colour band requests safely without hardcoded row-limit overflows', () => {
    const reqs = buildGoogleSheetFormatRequests(0, 2, 10) as Record<string, unknown>[];
    assert.ok(reqs.some((r) => 'appendDimension' in r));
    assert.ok(reqs.some((r) => 'deleteConditionalFormatRule' in r));
    assert.ok(reqs.some((r) => 'repeatCell' in r));
    assert.ok(reqs.some((r) => 'addConditionalFormatRule' in r));
    assert.ok(reqs.some((r) => 'autoResizeDimensions' in r));
    assert.equal(JSON.stringify(reqs).includes('2000'), false);

    assert.equal(
      extractGoogleSheetId(
        'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit#gid=0',
      ),
      '1AbCdEfGhIjKlMnOpQrStUvWxYz',
    );
    assert.equal(
      extractGoogleSheetId('1AbCdEfGhIjKlMnOpQrStUvWxYz'),
      '1AbCdEfGhIjKlMnOpQrStUvWxYz',
    );
    assert.equal(extractGoogleSheetId('https://onedrive.live.com/edit.aspx?resid=123'), undefined);
  });

  it('normalizes Supabase DB connection strings with TLS and bounded pool parameters', () => {
    const direct = buildResilientDatabaseUrl(
      'postgresql://postgres:secret@db.example.supabase.co:5432/postgres',
    );
    assert.ok(direct?.includes('sslmode=require'));
    assert.ok(direct?.includes('connection_limit=5'));
    assert.ok(direct?.includes('pool_timeout=30'));
    assert.ok(direct?.includes('connect_timeout=15'));

    const pooler = buildResilientDatabaseUrl(
      'postgresql://postgres.ref:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres',
    );
    assert.ok(pooler?.includes('pgbouncer=true'));
    assert.ok(pooler?.includes('statement_cache_size=0'));

    assert.equal(isTransientDbError({ code: 'P2024' }), true);
    assert.equal(isTransientDbError(new Error('Os { code: 10054, kind: ConnectionReset }')), true);
    assert.equal(isTransientDbError(new Error('Unique constraint failed')), false);
  });
});
