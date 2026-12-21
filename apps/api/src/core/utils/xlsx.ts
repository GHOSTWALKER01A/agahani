import { deflateRawSync } from 'node:zlib';
import { sanitizeSpreadsheetCell } from '@agahani/shared';

export type XlsxCell = string | number | boolean | Date | null | undefined;

export interface XlsxSheetInput {
  name: string;
  headers: string[];
  rows: XlsxCell[][];
  /**
   * Optional per-column colour band index (0=Slate, 1=White, 2=Sage, 3=Haldi Cream, 4=Lavender Mist, 5=Sandstone).
   * When omitted, columns automatically alternate across a clean 2-column grouping pattern.
   */
  columnBands?: number[];
  /** Disable semantic Green/Amber/Blue/Coral cell badges for status words on this sheet. */
  disableStatusBadges?: boolean;
}

const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function escapeXml(value: string): string {
  return value
    .replace(INVALID_XML_CHARS, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function sanitizeExcelString(value: string): string {
  return sanitizeSpreadsheetCell(value);
}

function colRef(indexZeroBased: number): string {
  let n = indexZeroBased + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function normalizeSheetNames(inputs: XlsxSheetInput[]): string[] {
  const used = new Set<string>();
  return inputs.map((sheet, idx) => {
    const cleaned =
      sheet.name
        .replace(/[\\/?*\[\]:]/g, ' ')
        .replace(/'/g, '')
        .trim()
        .slice(0, 31) || `Sheet${idx + 1}`;
    let candidate = cleaned;
    let suffix = 2;
    while (used.has(candidate.toLowerCase())) {
      const tag = `_${suffix++}`;
      candidate = `${cleaned.slice(0, 31 - tag.length)}${tag}`;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

// ============================================================================
// OOXML Colour & Style Table (Agahani Brand Column Pattern + Status Badges)
// ============================================================================
// Fonts:
// 0 = Normal charcoal (#1E1C1A), 1 = Navy header white bold (#FAF7F2),
// 2 = Bold Green (#1E5B31), 3 = Bold Amber (#8B5200), 4 = Bold Blue (#18304C), 5 = Bold Coral (#992B20)
//
// Fills:
// 0 = none, 1 = gray125 (OOXML spec reserved),
// 2 = Header Navy (#18304C),
// 3 = Band 0 Slate (#F3F6FA), 4 = Band 1 White (#FFFFFF), 5 = Band 2 Sage (#EFF7F1),
// 6 = Band 3 Haldi Cream (#FDF8EB), 7 = Band 4 Lavender Mist (#F4F3FA), 8 = Band 5 Sandstone (#F8F4EE),
// 9 = Status Green (#DCF2E2), 10 = Status Amber (#FEF0D5), 11 = Status Blue (#E2ECFA), 12 = Status Coral (#FBE4E0)

const BAND_COUNT = 6;
const STYLE_HEADER = 1;
// Each band has 4 sequential style slots: [text, int, decimal, wrap] starting at index 2
const bandTextStyle = (band: number) => 2 + (band % BAND_COUNT) * 4;
const bandIntStyle = (band: number) => 2 + (band % BAND_COUNT) * 4 + 1;
const bandDecStyle = (band: number) => 2 + (band % BAND_COUNT) * 4 + 2;
const bandWrapStyle = (band: number) => 2 + (band % BAND_COUNT) * 4 + 3;

const STATUS_STYLE_START = 2 + BAND_COUNT * 4; // 26
const STYLE_BADGE_GREEN = STATUS_STYLE_START;
const STYLE_BADGE_AMBER = STATUS_STYLE_START + 1;
const STYLE_BADGE_BLUE = STATUS_STYLE_START + 2;
const STYLE_BADGE_CORAL = STATUS_STYLE_START + 3;

function detectBadgeStyle(str: string): number | null {
  const upper = str.trim().toUpperCase();
  if (!upper || upper.length > 48) return null;
  const firstToken = upper.split(/[\s(]/)[0] ?? '';

  if (
    [
      'YES',
      'LIVE',
      'SYNCED',
      'PAID',
      'CONVERTED',
      'DELIVERED',
      'OK',
      'CHAMPION',
      'ACTIVE',
      'VERIFIED',
    ].includes(upper) ||
    firstToken === 'CONVERTED'
  ) {
    return STYLE_BADGE_GREEN;
  }
  if (
    [
      'NO',
      'WAITLIST',
      'WAITLISTED',
      'PENDING',
      'COMING_SOON',
      'RETRYING',
      'LOW',
      'AT_RISK',
      'CONTACTED',
      'SKIPPED_UNCONFIGURED',
    ].includes(upper) ||
    firstToken === 'WAITLISTED'
  ) {
    return STYLE_BADGE_AMBER;
  }
  if (
    ['NEW', 'OPEN', 'LOYAL', 'SENT', 'POPUP', 'WHATSAPP', 'STEADY', 'MEDIUM'].includes(upper) ||
    firstToken === 'NEW'
  ) {
    return STYLE_BADGE_BLUE;
  }
  if (
    ['FAILED', 'CRITICAL', 'OUT', 'LOST', 'SPAM', 'OVERDUE', 'HIGH', 'HIGH_NEED'].includes(upper) ||
    firstToken === 'LOST' ||
    firstToken === 'SPAM'
  ) {
    return STYLE_BADGE_CORAL;
  }
  return null;
}

function buildStylesXml(): string {
  const xfs: string[] = [
    `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>`,
    // 1: Header Navy
    `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>`,
  ];

  // Band fills are indices 3..8 (corresponding to bands 0..5)
  for (let b = 0; b < BAND_COUNT; b++) {
    const fillId = 3 + b;
    // text
    xfs.push(
      `<xf numFmtId="0" fontId="0" fillId="${fillId}" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
    );
    // int
    xfs.push(
      `<xf numFmtId="165" fontId="0" fillId="${fillId}" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
    );
    // decimal
    xfs.push(
      `<xf numFmtId="164" fontId="0" fillId="${fillId}" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
    );
    // wrap
    xfs.push(
      `<xf numFmtId="0" fontId="0" fillId="${fillId}" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>`,
    );
  }

  // Semantic badge styles (Green, Amber, Blue, Coral)
  xfs.push(
    `<xf numFmtId="0" fontId="2" fillId="9" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="3" fillId="10" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="4" fillId="11" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
    `<xf numFmtId="0" fontId="5" fillId="12" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`,
  );

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="2">` +
    `<numFmt numFmtId="164" formatCode="#,##0.00"/>` +
    `<numFmt numFmtId="165" formatCode="#,##0"/>` +
    `</numFmts>` +
    `<fonts count="6">` +
    `<font><sz val="11"/><color rgb="FF1E1C1A"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FFFAF7F2"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF1E5B31"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF8B5200"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF18304C"/><name val="Calibri"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FF992B20"/><name val="Calibri"/></font>` +
    `</fonts>` +
    `<fills count="13">` +
    `<fill><patternFill patternType="none"/></fill>` +
    `<fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FF18304C"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFF3F6FA"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFEFF7F1"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFFDF8EB"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFF4F3FA"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFF8F4EE"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFDCF2E2"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFFEF0D5"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFE2ECFA"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="FFFBE4E0"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="3">` +
    `<border><left/><right/><top/><bottom/><diagonal/></border>` +
    `<border><left/><right style="thin"><color rgb="FF2B4666"/></right><top/><bottom style="medium"><color rgb="FFD98A1B"/></bottom><diagonal/></border>` +
    `<border><left style="thin"><color rgb="FFE6E0D5"/></left><right style="thin"><color rgb="FFE6E0D5"/></right><top/><bottom style="thin"><color rgb="FFEAE4DA"/></bottom><diagonal/></border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
  );
}

function bandForColumn(sheet: XlsxSheetInput, colIdx: number): number {
  if (sheet.columnBands && sheet.columnBands[colIdx] !== undefined) {
    return sheet.columnBands[colIdx]!;
  }
  const defaultCycle = [0, 1, 2, 3, 4, 5];
  return defaultCycle[Math.floor(colIdx / 2) % defaultCycle.length]!;
}

function formatCellXml(
  ref: string,
  raw: XlsxCell,
  band: number,
  isHeader: boolean,
  allowBadges: boolean,
): { xml: string; displayLen: number } {
  if (isHeader) {
    const str = raw === null || raw === undefined ? '' : sanitizeExcelString(String(raw));
    return {
      xml: `<c r="${ref}" s="${STYLE_HEADER}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(str)}</t></is></c>`,
      displayLen: str.length,
    };
  }
  if (raw === null || raw === undefined || raw === '') {
    // Still emit styled empty cell so column background colour band stays continuous
    return {
      xml: `<c r="${ref}" s="${bandTextStyle(band)}" t="inlineStr"><is><t></t></is></c>`,
      displayLen: 0,
    };
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const style = Number.isInteger(raw) ? bandIntStyle(band) : bandDecStyle(band);
    return {
      xml: `<c r="${ref}" s="${style}" t="n"><v>${raw}</v></c>`,
      displayLen: String(raw).length,
    };
  }
  if (typeof raw === 'boolean') {
    return {
      xml: `<c r="${ref}" s="${raw ? STYLE_BADGE_GREEN : STYLE_BADGE_AMBER}" t="b"><v>${raw ? 1 : 0}</v></c>`,
      displayLen: raw ? 4 : 5,
    };
  }
  const str = raw instanceof Date ? raw.toISOString() : String(raw);
  const safe = sanitizeExcelString(str);
  const badgeStyle = allowBadges ? detectBadgeStyle(safe) : null;
  const styleId =
    badgeStyle ??
    (str.includes('\n') || str.length > 42 ? bandWrapStyle(band) : bandTextStyle(band));
  return {
    xml: `<c r="${ref}" s="${styleId}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(safe)}</t></is></c>`,
    displayLen: safe.split('\n')[0]?.length ?? safe.length,
  };
}

function buildWorksheetXml(sheet: XlsxSheetInput): string {
  const colCount = Math.max(sheet.headers.length, ...sheet.rows.map((r) => r.length), 1);
  const widths = new Array<number>(colCount).fill(12);
  const allowBadges = !sheet.disableStatusBadges;

  const headerCells = Array.from({ length: colCount }, (_, c) => {
    const band = bandForColumn(sheet, c);
    const formatted = formatCellXml(`${colRef(c)}1`, sheet.headers[c] ?? '', band, true, false);
    widths[c] = Math.max(widths[c]!, Math.min(44, formatted.displayLen + 5));
    return formatted.xml;
  });

  const rowsXml: string[] = [`<row r="1" ht="26" customHeight="1">${headerCells.join('')}</row>`];

  for (let rIdx = 0; rIdx < sheet.rows.length; rIdx++) {
    const rowNum = rIdx + 2;
    const row = sheet.rows[rIdx]!;
    const cellsXml: string[] = [];
    for (let c = 0; c < colCount; c++) {
      const band = bandForColumn(sheet, c);
      const formatted = formatCellXml(`${colRef(c)}${rowNum}`, row[c], band, false, allowBadges);
      if (formatted.xml) cellsXml.push(formatted.xml);
      if (formatted.displayLen > 0) {
        widths[c] = Math.max(widths[c]!, Math.min(48, formatted.displayLen + 3));
      }
    }
    rowsXml.push(`<row r="${rowNum}" ht="20" customHeight="1">${cellsXml.join('')}</row>`);
  }

  const colsXml = widths
    .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const lastCol = colRef(Math.max(0, colCount - 1));
  const lastRow = sheet.rows.length + 1;

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<dimension ref="A1:${lastCol}${lastRow}"/>` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="20"/>` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${rowsXml.join('')}</sheetData>` +
    (sheet.headers.length > 0 ? `<autoFilter ref="A1:${lastCol}${lastRow}"/>` : '') +
    `</worksheet>`
  );
}

interface ZipEntryInput {
  name: string;
  content: Buffer;
}

function buildZipArchive(entries: ZipEntryInput[]): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const compressed = deflateRawSync(entry.content, { level: 6 });
    const crc = crc32(entry.content);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.content.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.content.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralSize = centralChunks.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, ...centralChunks, eocd]);
}

/**
 * Generates a styled OOXML `.xlsx` workbook buffer with Agahani column colour bands,
 * navy/gold frozen headers, auto-filters, and semantic status badges.
 */
export function buildXlsxWorkbook(sheets: XlsxSheetInput[]): Buffer {
  const safeSheets =
    sheets.length > 0 ? sheets : [{ name: 'Sheet1', headers: ['Empty'], rows: [] }];
  const names = normalizeSheetNames(safeSheets);

  const sheetOverrides = safeSheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('');

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
    sheetOverrides +
    `</Types>`;

  const rootRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`;

  const workbookXml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets>` +
    names
      .map(
        (name, idx) =>
          `<sheet name="${escapeXml(name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`,
      )
      .join('') +
    `</sheets>` +
    `</workbook>`;

  const workbookRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    safeSheets
      .map(
        (_, idx) =>
          `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`,
      )
      .join('') +
    `<Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    `</Relationships>`;

  const entries: ZipEntryInput[] = [
    { name: '[Content_Types].xml', content: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', content: Buffer.from(rootRels, 'utf8') },
    { name: 'xl/workbook.xml', content: Buffer.from(workbookXml, 'utf8') },
    { name: 'xl/_rels/workbook.xml.rels', content: Buffer.from(workbookRels, 'utf8') },
    { name: 'xl/styles.xml', content: Buffer.from(buildStylesXml(), 'utf8') },
  ];

  safeSheets.forEach((sheet, idx) => {
    entries.push({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      content: Buffer.from(buildWorksheetXml(sheet), 'utf8'),
    });
  });

  return buildZipArchive(entries);
}
