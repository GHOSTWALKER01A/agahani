'use client';

import { catchError, type ErrorInfo } from 'next/error';
import { FailureFallback } from './failure-fallback';

interface SectionErrorBoundaryProps {
  variant?: 'page' | 'panel';
  /** Runs before the section re-renders, e.g. QueryErrorResetBoundary's reset. */
  onReset?: () => void;
}

function SectionErrorFallback(
  { variant, onReset }: SectionErrorBoundaryProps,
  { error, reset }: ErrorInfo,
) {
  return (
    <FailureFallback
      error={error}
      variant={variant}
      onRetry={() => {
        onReset?.();
        // The section's data is fetched in the browser, so re-rendering is enough: no need for
        // retry(), which would also re-fetch the route's server components.
        reset();
      }}
    />
  );
}

/**
 * Error boundary for one section of a screen. Built on Next's catchError, so it clears itself on
 * client navigation and lets notFound() and redirect() through to the router.
 */
export const SectionErrorBoundary = catchError(SectionErrorFallback);
