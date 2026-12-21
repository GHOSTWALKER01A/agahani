import type { FieldValues, Path, Resolver, UseFormSetError } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '../api/client';

/**
 * Typed bridge for Zod v4 schemas with coercion/defaults under React Hook Form v7
 * without resorting to `as unknown as Resolver<FieldValues>` casts in feature forms.
 */
export function zodFormResolver<T extends FieldValues>(schema: unknown): Resolver<T> {
  return zodResolver(schema as Parameters<typeof zodResolver>[0]) as unknown as Resolver<T>;
}

/** Maps API validation errors onto form fields. Returns true when at least one field matched. */
export function applyServerErrors<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  knownFields?: readonly string[],
): boolean {
  if (!(err instanceof ApiError) || !err.errors.length) return false;
  let matched = false;
  for (const e of err.errors) {
    if (!e.path) continue;
    if (knownFields && !knownFields.some((f) => e.path === f || e.path.startsWith(`${f}.`)))
      continue;
    setError(e.path as Path<T>, { type: 'server', message: e.message });
    matched = true;
  }
  return matched;
}

/**
 * Parses a numeric text input. Empty or non-numeric input is `null` ("missing"), never 0:
 * `Number('')` is 0, which would silently turn a cleared lab value into a passing result.
 */
export function parseOptionalNumber(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

/** ISO timestamp → value for <input type="date">. */
export const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : '');

/** API detail object → form defaults: nulls become undefined, ISO dates become yyyy-mm-dd. */
export function toFormDefaults<T extends Record<string, unknown>>(
  obj: T,
  dateKeys: readonly string[] = [],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null) continue;
    out[k] = dateKeys.includes(k) && typeof v === 'string' ? toDateInput(v) : v;
  }
  return out;
}

/** Fields the user emptied while editing, so the API can clear them. */
export function collectCleared(
  dirty: Record<string, unknown>,
  values: Record<string, unknown>,
  clearable: readonly string[],
): string[] {
  return clearable.filter((k) => {
    if (!dirty[k]) return false;
    const v = values[k];
    return v === undefined || v === null || v === '' || (typeof v === 'number' && Number.isNaN(v));
  });
}

export function firstErrorPath(errors: Record<string, unknown>, prefix = ''): string | null {
  for (const [k, v] of Object.entries(errors)) {
    if (!v || typeof v !== 'object') continue;
    const path = prefix ? `${prefix}.${k}` : k;
    if ('message' in v && typeof (v as { message?: unknown }).message === 'string') return path;
    const nested = firstErrorPath(v as Record<string, unknown>, path);
    if (nested) return nested;
  }
  return null;
}

/**
 * Debounced search inputs keep a local draft and push it to the URL after a pause. When the
 * URL value comes back it may be an *echo* of what this input sent earlier, while the person
 * has kept typing: overwriting the draft then loses keystrokes. Only a value we did not send
 * (clear filters, back button, a link) replaces the draft.
 */
export function reconcileSearchDraft(draft: string, lastEmitted: string | null, incoming: string) {
  return incoming === lastEmitted ? draft : incoming;
}
