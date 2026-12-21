'use client';

import { Suspense, type ReactNode } from 'react';
import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { ClientOnly } from './client-only';
import { SectionErrorBoundary } from './section-error-boundary';

interface QueryBoundaryProps {
  children: ReactNode;
  /** Shown while loading (and on the server). Match the section's shape: Table/Panel/StatBand. */
  fallback?: ReactNode;
  variant?: 'page' | 'panel';
}

/**
 * Loading and failure handling for a section that reads with useSuspenseQuery.
 *
 * - The section only renders in the browser (see ClientOnly); the server sends the skeleton.
 * - While it loads, `fallback` shows. Wrap changes of its query keys in a transition, or derive
 *   them from useDeferredValue, so later loads keep the current content instead of the skeleton.
 * - If the first load fails, a status-aware message replaces it, and "Try again" refetches the
 *   failed queries. A failed background refresh keeps the data on screen (the QueryCache toasts).
 */
export function QueryBoundary({
  children,
  fallback = <PageSkeleton />,
  variant = 'page',
}: QueryBoundaryProps) {
  return (
    <ClientOnly fallback={fallback}>
      <QueryErrorResetBoundary>
        {({ reset }) => (
          <SectionErrorBoundary variant={variant} onReset={reset}>
            <Suspense fallback={fallback}>{children}</Suspense>
          </SectionErrorBoundary>
        )}
      </QueryErrorResetBoundary>
    </ClientOnly>
  );
}
