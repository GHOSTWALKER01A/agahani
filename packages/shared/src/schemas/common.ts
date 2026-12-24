import { z } from 'zod';
import { INDIA_BOUNDS, STATE_CODES } from '../constants/indian-states';

/** Form inputs send '' for empty fields and NaN for empty number inputs; treat both as "not provided". */
export const emptyToUndefined = (v: unknown) =>
  v === '' || v === null || (typeof v === 'number' && Number.isNaN(v)) ? undefined : v;

const toNumberish = (v: unknown) => {
  const x = emptyToUndefined(v);
  if (typeof x === 'string') {
    const n = Number(x.replace(/,/g, ''));
    return Number.isNaN(n) ? x : n;
  }
  return x;
};

export const requiredText = (max = 255, min = 1) =>
  z
    .string({ message: 'Required' })
    .trim()
    .min(min, min > 1 ? `At least ${min} characters` : 'Required')
    .max(max, `At most ${max} characters`);

export const optionalText = (max = 255) =>
  z.preprocess(
    emptyToUndefined,
    z.string().trim().max(max, `At most ${max} characters`).optional(),
  );

export const requiredNumber = (opts: { min?: number; max?: number; int?: boolean } = {}) => {
  let n = z.number({ message: 'Enter a number' });
  if (opts.int) n = n.int('Whole numbers only');
  if (opts.min !== undefined) n = n.min(opts.min, `Must be at least ${opts.min}`);
  if (opts.max !== undefined) n = n.max(opts.max, `Must be at most ${opts.max}`);
  return z.preprocess(toNumberish, n);
};

export const optionalNumber = (opts: { min?: number; max?: number; int?: boolean } = {}) => {
  let n = z.number({ message: 'Enter a number' });
  if (opts.int) n = n.int('Whole numbers only');
  if (opts.min !== undefined) n = n.min(opts.min, `Must be at least ${opts.min}`);
  if (opts.max !== undefined) n = n.max(opts.max, `Must be at most ${opts.max}`);
  return z.preprocess(toNumberish, n.optional());
};

/**
 * Dates cross the wire as ISO strings ('2026-11-24' or a full ISO timestamp) and become Date objects after parsing.
 * Using a string schema (rather than z.coerce.date) keeps every DTO representable in OpenAPI / JSON Schema.
 */
const isoDate = () =>
  z
    .union([z.iso.date(), z.iso.datetime({ offset: true })], { message: 'Enter a valid date' })
    .transform((s) => new Date(s));

const dateInput = (v: unknown) =>
  v instanceof Date ? (Number.isNaN(v.getTime()) ? v : v.toISOString()) : emptyToUndefined(v);

export const optionalDate = () => z.preprocess(dateInput, isoDate().optional());

export const requiredDate = () => z.preprocess(dateInput, isoDate());

export const optionalEnum = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(emptyToUndefined, z.enum(values).optional());

export const optionalId = () =>
  z.preprocess(emptyToUndefined, z.string().min(1).max(40).optional());

export const booleanish = () =>
  z.preprocess(
    (v) => (v === 'true' ? true : v === 'false' ? false : emptyToUndefined(v)),
    z.boolean().optional(),
  );

// ---------- Indian identifiers ----------
const normalizeMobile = (v: unknown) =>
  typeof v === 'string' ? v.replace(/[\s()-]/g, '').replace(/^(\+91|91|0)(?=[6-9]\d{9}$)/, '') : v;

export const MOBILE_REGEX = /^[6-9]\d{9}$/;
export const indianMobile = () =>
  z.preprocess(
    normalizeMobile,
    z.string({ message: 'Required' }).regex(MOBILE_REGEX, 'Enter a 10-digit Indian mobile number'),
  );
export const optionalIndianMobile = () =>
  z.preprocess(
    (v) => emptyToUndefined(normalizeMobile(v)),
    z.string().regex(MOBILE_REGEX, 'Enter a 10-digit Indian mobile number').optional(),
  );

const upper = (v: unknown) => (typeof v === 'string' ? v.trim().toUpperCase() : v);
const optionalPattern = (
  re: RegExp,
  message: string,
  transform: (v: unknown) => unknown = (v) => v,
) => z.preprocess((v) => emptyToUndefined(transform(v)), z.string().regex(re, message).optional());

export const optionalEmail = () =>
  z.preprocess(
    (v) => emptyToUndefined(typeof v === 'string' ? v.trim().toLowerCase() : v),
    z.email('Enter a valid email').optional(),
  );
export const optionalPincode = () => optionalPattern(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code');
export const optionalIfsc = () =>
  optionalPattern(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC looks like SBIN0001234', upper);
export const optionalPan = () =>
  optionalPattern(/^[A-Z]{5}\d{4}[A-Z]$/, 'PAN looks like ABCDE1234F', upper);
export const optionalGstin = () =>
  optionalPattern(
    /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
    'Enter a valid 15-character GSTIN',
    upper,
  );
export const optionalCin = () =>
  optionalPattern(/^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/, 'Enter a valid 21-character CIN', upper);
export const optionalBankAccount = () =>
  optionalPattern(/^\d{9,18}$/, 'Account numbers are 9–18 digits');
export const optionalUpi = () =>
  optionalPattern(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/, 'UPI ID looks like name@bank');
export const optionalFssai = () =>
  optionalPattern(/^\d{14}$/, 'FSSAI licence numbers are 14 digits');

export const stateCode = () => z.enum(STATE_CODES, { message: 'Choose a state' });
export const optionalStateCode = () => optionalEnum(STATE_CODES);

export const optionalLatitude = () =>
  optionalNumber({ min: INDIA_BOUNDS.minLat, max: INDIA_BOUNDS.maxLat });
export const optionalLongitude = () =>
  optionalNumber({ min: INDIA_BOUNDS.minLng, max: INDIA_BOUNDS.maxLng });

export const stringList = (max = 20, itemMax = 60) =>
  z.array(z.string().trim().min(1).max(itemMax)).max(max).default([]);

export const urlList = (max = 10) => z.array(z.url('Enter a valid URL')).max(max).default([]);

// ---------- PATCH schemas ----------
type WithoutDefault<T> = T extends z.ZodDefault<infer Inner> ? Inner : T;

/**
 * The same object with every top-level `.default()` removed. Build PATCH schemas from this before
 * `.partial()`: Zod 4 still applies defaults to absent keys of a partial object, so `{ notes }` would
 * come out as `{ notes, status: 'PLANNED', crops: [], … }` and overwrite stored values.
 */
export function withoutDefaults<S extends z.ZodRawShape>(schema: z.ZodObject<S>) {
  const shape = Object.fromEntries(
    Object.entries(schema.shape).map(([key, field]) => [
      key,
      field instanceof z.ZodDefault ? field.removeDefault() : field,
    ]),
  ) as { [K in keyof S]: WithoutDefault<S[K]> };
  return z.object(shape);
}

// ---------- Pagination ----------
export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: optionalText(100),
  sortBy: optionalText(40),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const IdParamSchema = z.object({ id: z.string().min(1).max(40) });
