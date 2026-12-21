/**
 * RFC-4180 CSV parser supporting quoted fields, embedded commas/newlines, BOM stripping,
 * and automatic detection/skipping of the bilingual Hindi helper row (row 2).
 */
export function parseCsvRows(rawText: string): {
  headers: string[];
  rows: { rowNumber: number; values: Record<string, string> }[];
} {
  const text = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) matrix.push(row);

  if (matrix.length === 0) return { headers: [], rows: [] };
  const headers = matrix[0]!;
  const rows: { rowNumber: number; values: Record<string, string> }[] = [];

  for (let rIdx = 1; rIdx < matrix.length; rIdx++) {
    const cells = matrix[rIdx]!;
    // Skip the Hindi description second header row if present in template uploads
    if (rIdx === 1 && cells.some((c) => /[\u0900-\u097F]/.test(c)) && cells[0]?.includes('(')) {
      continue;
    }
    const values: Record<string, string> = {};
    headers.forEach((h, cIdx) => {
      values[h] = cells[cIdx] ?? '';
    });
    rows.push({ rowNumber: rIdx + 1, values });
  }

  return { headers, rows };
}
