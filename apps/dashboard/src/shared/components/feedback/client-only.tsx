'use client';

import type { ReactNode } from 'react';
import { useHydrated } from '@/core/hooks/use-hydrated';

/**
 * Renders `fallback` on the server and during hydration, `children` afterwards.
 *
 * Dashboard data is fetched from the browser (a relative /backend URL with the person's cookies),
 * so a section that reads with useSuspenseQuery must not render on the server, where that request
 * would fail.
 */
export function ClientOnly({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return useHydrated() ? children : fallback;
}
