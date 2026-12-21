'use client';

import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { FailureFallback } from '@/shared/components/feedback/failure-fallback';

const digestOf = (error: unknown) =>
  error instanceof Error && 'digest' in error && typeof error.digest === 'string'
    ? error.digest
    : undefined;

/** A screen that failed to render or load. Next clears it when the person navigates away. */
export default function DashboardRouteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  // Without this, "Try again" would re-render with the failed queries' cached errors.
  const { reset } = useQueryErrorResetBoundary();
  return (
    <FailureFallback
      error={error}
      digest={digestOf(error)}
      onRetry={() => {
        reset();
        retry();
      }}
    />
  );
}
