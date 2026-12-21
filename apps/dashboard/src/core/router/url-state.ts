'use client';

import { useOptimistic, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/** Pure URL query string builder used by useUrlFilters (unit-testable without React DOM). */
export function applyUrlFilterPatch<T extends Record<string, string>>(
  currentSearch: string,
  defaults: T,
  patch: Partial<T>,
): string {
  const next = new URLSearchParams(currentSearch);
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === '' || v === defaults[k]) next.delete(k);
    else next.set(k, String(v));
  }
  if (!('page' in patch)) next.delete('page');
  return next.toString();
}

/**
 * Reads the filters a screen knows about from the query string, falling back to `defaults`.
 * `sortOrder` is forwarded to the API as-is, so a hand-edited value (`?sortOrder=up`) would fail
 * the whole list request: anything other than asc/desc falls back to the default.
 */
export function readUrlFilters<T extends Record<string, string>>(
  sp: { get(name: string): string | null },
  defaults: T,
): T {
  const out: Record<string, string> = { ...defaults };
  for (const k of Object.keys(defaults)) {
    const v = sp.get(k);
    if (v === null) continue;
    if (k === 'sortOrder' && v !== 'asc' && v !== 'desc') continue;
    out[k] = v;
  }
  return out as T;
}

/** Narrows a sort order already validated by readUrlFilters, without a cast. */
export const asSortOrder = (v: string): 'asc' | 'desc' => (v === 'asc' ? 'asc' : 'desc');

/**
 * Filters kept in the URL, so filtered views can be bookmarked and shared.
 *
 * Returns `[values, set, { applied, isPending }]`:
 * - `values`: what the person just chose. Bind the filter controls to these.
 * - `applied`: what the URL says in this render. Build query keys from these, never from `values`.
 * - `isPending`: true while a change is loading. Dim the rows it is about to replace.
 *
 * A change is a transition (Next's router navigates in one). If the new list suspends, React keeps
 * the current rows on screen until it is ready, instead of showing the loading skeleton; the
 * optimistic `values` keep the controls showing the new choice meanwhile (a controlled select would
 * otherwise snap back until the transition commits).
 */
export function useUrlFilters<T extends Record<string, string>>(defaults: T) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [chosen, setChosen] = useOptimistic(sp.toString());

  const set = (patch: Partial<T>) => {
    // From the optimistic string, so quick successive changes build on each other.
    const q = applyUrlFilterPatch(chosen, defaults, patch);
    startTransition(() => {
      setChosen(q);
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    });
  };

  return [
    readUrlFilters(new URLSearchParams(chosen), defaults),
    set,
    { applied: readUrlFilters(sp, defaults), isPending },
  ] as const;
}

export function useSortToggle<T extends { sortBy: string; sortOrder: string }>(
  values: T,
  set: (p: Partial<T>) => void,
) {
  return (key: string) =>
    set({
      sortBy: key,
      sortOrder: values.sortBy === key && values.sortOrder === 'desc' ? 'asc' : 'desc',
    } as Partial<T>);
}
