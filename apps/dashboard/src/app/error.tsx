'use client';

import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { FailureFallback } from '@/shared/components/feedback/failure-fallback';

const digestOf = (error: unknown) =>
  error instanceof Error && 'digest' in error && typeof error.digest === 'string'
    ? error.digest
    : undefined;

/** Errors outside the dashboard shell: the sign-in page, or the shell's own layout. */
export default function RootRouteError({ error, retry }: { error: unknown; retry: () => void }) {
  const { reset } = useQueryErrorResetBoundary();
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <FailureFallback
        error={error}
        digest={digestOf(error)}
        onRetry={() => {
          reset();
          retry();
        }}
      />
    </main>
  );
}
