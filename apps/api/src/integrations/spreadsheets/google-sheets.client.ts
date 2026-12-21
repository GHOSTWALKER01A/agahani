import { Injectable } from '@nestjs/common';
import { createSign } from 'node:crypto';
import { SHEET_COLUMN_BANDS, SHEET_HEADERS } from './leads-workbook.builder';

export interface GoogleServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

const GSHEET_BAND_COLORS: { red: number; green: number; blue: number }[] = [
  { red: 0.953, green: 0.965, blue: 0.98 }, // #F3F6FA Slate
  { red: 1.0, green: 1.0, blue: 1.0 }, // #FFFFFF Crisp White
  { red: 0.937, green: 0.969, blue: 0.945 }, // #EFF7F1 Sage Mint
  { red: 0.992, green: 0.973, blue: 0.922 }, // #FDF8EB Haldi Cream
  { red: 0.957, green: 0.953, blue: 0.98 }, // #F4F3FA Lavender Mist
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

  requests.push({
    repeatCell: {
      range: {
        sheetId: numericSheetId,
        startRowIndex: 0,
        endRowIndex: 1,
        startColumnIndex: 0,
        endColumnIndex: 14,
      },
      cell: {
        userEnteredFormat: {
          backgroundColor: { red: 0.094, green: 0.188, blue: 0.298 },
          horizontalAlignment: 'LEFT',
          verticalAlignment: 'MIDDLE',
          wrapStrategy: 'WRAP',
          textFormat: {
            bold: true,
            fontSize: 10,
            foregroundColor: { red: 0.98, green: 0.969, blue: 0.949 },
          },
          borders: {
            bottom: borderGold,
            right: { style: 'SOLID', color: { red: 0.169, green: 0.275, blue: 0.4 } },
          },
        },
      },
      fields:
        'userEnteredFormat(backgroundColor,horizontalAlignment,verticalAlignment,wrapStrategy,textFormat,borders)',
    },
  });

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
              foregroundColor:
                startCol === 0
                  ? { red: 0.094, green: 0.188, blue: 0.298 }
                  : { red: 0.118, green: 0.11, blue: 0.102 },
            },
            borders: { left: borderThin, right: borderThin, bottom: borderThin },
          },
        },
        fields:
          'userEnteredFormat(backgroundColor,verticalAlignment,wrapStrategy,textFormat,borders)',
      },
    });
    startCol = endCol;
  }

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
          ranges: [
            {
              sheetId: numericSheetId,
              startRowIndex: 1,
              startColumnIndex: colIndex,
              endColumnIndex: colIndex + 1,
            },
          ],
          booleanRule: {
            condition: { type, values: [{ userEnteredValue: value }] },
            format: { backgroundColor: bg, textFormat: { bold: true, foregroundColor: fg } },
          },
        },
      },
    });
  };

  addRule(
    8,
    'TEXT_EQ',
    'Yes',
    { red: 0.863, green: 0.949, blue: 0.886 },
    { red: 0.118, green: 0.357, blue: 0.192 },
  );
  addRule(
    8,
    'TEXT_EQ',
    'No',
    { red: 0.996, green: 0.941, blue: 0.835 },
    { red: 0.545, green: 0.322, blue: 0.0 },
  );
  addRule(
    13,
    'TEXT_CONTAINS',
    'ACTIVE_HOUSEHOLD',
    { red: 0.863, green: 0.949, blue: 0.886 },
    { red: 0.118, green: 0.357, blue: 0.192 },
  );
  addRule(
    13,
    'TEXT_CONTAINS',
    'WAITLISTED',
    { red: 0.996, green: 0.941, blue: 0.835 },
    { red: 0.545, green: 0.322, blue: 0.0 },
  );
  addRule(
    13,
    'TEXT_CONTAINS',
    'NEW',
    { red: 0.886, green: 0.925, blue: 0.98 },
    { red: 0.094, green: 0.188, blue: 0.298 },
  );
  addRule(
    13,
    'TEXT_CONTAINS',
    'ARCHIVED',
    { red: 0.984, green: 0.894, blue: 0.878 },
    { red: 0.6, green: 0.169, blue: 0.125 },
  );

  requests.push({
    setBasicFilter: {
      filter: {
        range: {
          sheetId: numericSheetId,
          startRowIndex: 0,
          startColumnIndex: 0,
          endColumnIndex: 14,
        },
      },
    },
  });
  requests.push({
    autoResizeDimensions: {
      dimensions: { sheetId: numericSheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 14 },
    },
  });

  return requests;
}

/** HTTP client for Google Sheets API v4 using service-account RS256 OAuth assertions. */
@Injectable()
export class GoogleSheetsClient {
  tabPrefix(tab: string): string {
    const clean = tab.trim().replace(/'/g, '');
    return clean ? `'${clean}'!` : '';
  }

  async getAccessToken(sa: GoogleServiceAccount): Promise<string> {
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
    const assertion = `${unsigned}.${signer.sign(sa.private_key, 'base64url')}`;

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

  async getSpreadsheetMeta(sa: GoogleServiceAccount, sheetId: string) {
    const token = await this.getAccessToken(sa);
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}?fields=properties.title,sheets.properties.title`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) },
    );
    return { res, token };
  }

  async updateRowValues(
    sheetId: string,
    sheetTab: string,
    rowNumber: number,
    row: string[],
    token: string,
  ): Promise<Response> {
    const range = `${this.tabPrefix(sheetTab)}A${rowNumber}:N${rowNumber}`;
    return fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [row] }),
        signal: AbortSignal.timeout(10_000),
      },
    );
  }

  async appendRow(
    sheetId: string,
    sheetTab: string,
    row: string[],
    token: string,
  ): Promise<number | null> {
    await this.ensureHeaderRow(sheetId, sheetTab, token);
    const appendRange = `${this.tabPrefix(sheetTab)}A1`;
    const res = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [row] }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Sheets API ${res.status}: ${text.slice(0, 200)}`);
    }
    const payload = (await res.json()) as { updates?: { updatedRange?: string } };
    const match = payload.updates?.updatedRange?.match(/!A(\d+)/);
    return match ? Number(match[1]) : null;
  }

  async replaceAllRows(
    sheetId: string,
    sheetTab: string,
    rows: string[][],
    token: string,
  ): Promise<void> {
    const prefix = this.tabPrefix(sheetTab);
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${prefix}A1:N`)}:clear`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10_000),
      },
    );
    const putRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${prefix}A1`)}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [[...SHEET_HEADERS], ...rows] }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!putRes.ok) {
      const text = await putRes.text().catch(() => '');
      throw new Error(`Google Sheets rebuild failed ${putRes.status}: ${text.slice(0, 180)}`);
    }
  }

  async ensureHeaderRow(sheetId: string, sheetTab: string, token: string): Promise<void> {
    const headRange = `${this.tabPrefix(sheetTab)}A1:N1`;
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

    await this.applyFormatting(sheetId, sheetTab, token).catch(() => undefined);
  }

  async applyFormatting(sheetId: string, sheetTab: string, token: string): Promise<void> {
    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}?fields=sheets(properties(sheetId,title,gridProperties.columnCount),conditionalFormats)`,
      { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10_000) },
    );
    if (!metaRes.ok) throw new Error(`Sheets metadata ${metaRes.status}`);
    const meta = (await metaRes.json()) as {
      sheets?: {
        properties?: {
          sheetId?: number;
          title?: string;
          gridProperties?: { columnCount?: number };
        };
        conditionalFormats?: unknown[];
      }[];
    };
    const match =
      meta.sheets?.find(
        (s) => s.properties?.title?.toLowerCase() === sheetTab.trim().toLowerCase(),
      ) ?? meta.sheets?.[0];
    const numericId = match?.properties?.sheetId;
    if (numericId === undefined) return;

    const existingCols = match?.properties?.gridProperties?.columnCount ?? 14;
    const requests = buildGoogleSheetFormatRequests(
      numericId,
      match?.conditionalFormats?.length ?? 0,
      existingCols,
    );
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
}
