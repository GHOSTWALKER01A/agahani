'use client';

import { AlertTriangle, Lock, RotateCcw, SearchX } from 'lucide-react';
import { describeFailure } from '@/core/api/describe-failure';
import { cn } from '@/core/utils/cn';
import { Button, ButtonLink } from '@/shared/components/ui/button';

export interface FailureFallbackProps {
  error: unknown;
  /** Shown only when retrying can help (not for a 403 or 404). */
  onRetry?: () => void;
  /** Next's error digest, for errors from the server. */
  digest?: string;
  /** `page` for a whole screen, `panel` for one section of it. */
  variant?: 'page' | 'panel';
}

/** Status-aware error state: what failed, whether to retry, and a reference for support. */
export function FailureFallback({
  error,
  onRetry,
  digest,
  variant = 'page',
}: FailureFallbackProps) {
  const failure = describeFailure(error);
  const reference = failure.requestId ?? digest;
  const Icon =
    failure.kind === 'not-found' ? SearchX : failure.kind === 'forbidden' ? Lock : AlertTriangle;
  const retry = failure.canRetry ? onRetry : undefined;
  const page = variant === 'page';

  return (
    <div
      role="alert"
      className={cn(
        'rounded-lg border border-sindoor-200 bg-sindoor-50 text-sindoor-900',
        page ? 'mx-auto my-8 max-w-lg p-6' : 'p-4',
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-sindoor-700" aria-hidden />
        <div className="space-y-3">
          <div>
            <h2 className={cn('font-display text-sindoor-900', page ? 'text-xl' : 'text-lg')}>
              {failure.title}
            </h2>
            <p className="mt-1 text-sm text-sindoor-800">{failure.message}</p>
            {reference && (
              <p className="mt-2 text-xs text-sindoor-700">
                Reference: <code className="font-mono select-all">{reference}</code>
              </p>
            )}
          </div>
          {(retry || failure.kind === 'not-found') && (
            <div className="flex flex-wrap gap-2">
              {retry && (
                <Button variant="secondary" size="sm" onClick={retry}>
                  <RotateCcw className="size-3.5" aria-hidden />
                  Try again
                </Button>
              )}
              {failure.kind === 'not-found' && page && (
                <ButtonLink href="/" variant="secondary" size="sm">
                  Go to the home page
                </ButtonLink>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
