const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrPrecise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

export const toNumber = (v: unknown): number => {
  if (v === null || v === undefined || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** ₹12,34,567 (Indian digit grouping). */
export const formatInr = (v: unknown, precise = false) => (precise ? inrPrecise : inr).format(toNumber(v));

/** Compact Indian notation: ₹4.2 L, ₹1.3 Cr. */
export function formatInrCompact(v: unknown): string {
  const n = toNumber(v);
  const abs = Math.abs(n);
  const trim = (x: string) => (x.includes('.') ? x.replace(/\.?0+$/, '') : x);
  if (abs >= 1e7) return `₹${trim((n / 1e7).toFixed(abs >= 1e9 ? 0 : 2))} Cr`;
  if (abs >= 1e5) return `₹${trim((n / 1e5).toFixed(1))} L`;
  if (abs >= 1e3) return `₹${trim((n / 1e3).toFixed(1))}k`;
  return inr.format(n);
}

export const formatNumber = (v: unknown) => num.format(toNumber(v));

export function formatQty(v: unknown, unit?: string | null): string {
  const u = unit ? ` ${unit === 'QUINTAL' ? 'qtl' : unit === 'TONNE' ? 't' : unit.toLowerCase()}` : '';
  return `${num.format(toNumber(v))}${u}`;
}

export function maskTail(value: string | null | undefined, visible = 4): string {
  if (!value) return '—';
  return `•••• ${value.slice(-visible)}`;
}

export function fullName(p: { firstName?: string | null; lastName?: string | null }): string {
  return [p.firstName, p.lastName].filter(Boolean).join(' ') || '—';
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Escapes and protects a CSV cell against Excel/LibreOffice formula injection (P0 security rule).
 * Any value starting with =, +, -, @, tab, or CR is prefixed with an apostrophe before CSV quoting.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  const safe = CSV_FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
