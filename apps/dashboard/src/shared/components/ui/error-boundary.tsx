'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './button';

interface ErrorFallbackProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function RouteErrorFallback({
  title = 'Could not load this view',
  message = 'An unexpected error occurred while rendering this section.',
  onRetry,
}: ErrorFallbackProps) {
  return (
    <div
      role="alert"
      className="mx-auto my-8 max-w-lg rounded-lg border border-sindoor-200 bg-sindoor-50 p-6 text-sindoor-900"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-sindoor-700" aria-hidden />
        <div className="space-y-3">
          <div>
            <h2 className="font-display text-xl text-sindoor-900">{title}</h2>
            <p className="mt-1 text-sm text-sindoor-800">{message}</p>
          </div>
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              <RotateCcw className="size-3.5" aria-hidden />
              Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

interface BoundaryProps {
  children: ReactNode;
  title?: string;
}

interface BoundaryState {
  error: Error | null;
}

/** Catches client runtime exceptions inside feature panels so the sidebar shell remains usable. */
export class DashboardErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error details shown inline in RouteErrorFallback without leaking raw stack traces.
  }

  render() {
    if (this.state.error) {
      return (
        <RouteErrorFallback
          title={this.props.title ?? 'Something went wrong'}
          message={this.state.error.message}
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
