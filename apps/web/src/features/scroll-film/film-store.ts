'use client';

import { useSyncExternalStore } from 'react';

/** Current frame, kept outside React so a scroll tick only re-renders the overlays that change. */
export interface FilmStore {
  get: () => number;
  set: (frame: number) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createFilmStore(): FilmStore {
  let frame = 0;
  const listeners = new Set<() => void>();
  return {
    get: () => frame,
    set: (next) => {
      if (next === frame) return;
      frame = next;
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Reads one value from the current frame. Return a string, number or boolean, never a new object. */
export function useFilmFrame<T extends string | number | boolean>(
  store: FilmStore,
  select: (frame: number) => T,
): T {
  return useSyncExternalStore(
    store.subscribe,
    () => select(store.get()),
    () => select(0),
  );
}
