'use client';

import { useSyncExternalStore } from 'react';

const MINUTE = 60_000;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // One shared timer for every subscriber; React re-renders only when the minute changes.
  timer ??= setInterval(() => listeners.forEach((l) => l()), 15_000);
  return () => {
    listeners.delete(onChange);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

// Rounded to the minute, so repeated reads within a render agree (getSnapshot must be stable).
const currentMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/**
 * The current time, updated every minute. Pass it to timeAgo/dueLabel instead of letting them read
 * Date.now() during render: a value read during render is invisible to the React Compiler, which
 * would keep showing "5 min ago" forever.
 */
export function useNow(): number {
  return useSyncExternalStore(subscribe, currentMinute, currentMinute);
}
