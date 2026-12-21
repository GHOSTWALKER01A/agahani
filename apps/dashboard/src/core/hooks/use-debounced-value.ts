'use client';

import { useEffect, useState } from 'react';

/**
 * Returns `value` once it has stopped changing for `delayMs`.
 * Use it with primitives (strings, numbers): an object created during render is new every time.
 */
export function useDebouncedValue<T extends string | number | boolean | null | undefined>(
  value: T,
  delayMs = 400,
): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}
