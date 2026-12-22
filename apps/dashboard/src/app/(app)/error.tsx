'use client';

import { RouteErrorFallback } from '@/shared/components/ui/error-boundary';

export default function DashboardRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorFallback
      title="This screen encountered an error"
      message={error.message || 'An unexpected error occurred while loading this page.'}
      onRetry={reset}
    />
  );
}
