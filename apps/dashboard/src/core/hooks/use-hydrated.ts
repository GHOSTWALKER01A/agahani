'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False during server rendering and hydration, true afterwards. Use it to show UI that depends on
 * browser-only state (localStorage, matchMedia) without a hydration mismatch, and without the
 * setState-in-effect pattern the React Compiler lint rejects.
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
