'use client';

import { useState, type ReactNode } from 'react';
import { LoaderCircle, Menu } from 'lucide-react';
import { useSession } from '@/core/api/queries';
import { DashboardErrorBoundary } from '@/shared/components/ui/error-boundary';
import { Sidebar } from './sidebar';
import { Wordmark } from './wordmark';

export function AppShell({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useSession();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-white px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Sidebar user={user} open={open} onClose={() => setOpen(false)} />
      <div className="min-w-0">
        <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-neel-800 bg-neel-900 px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded p-1.5 text-neel-100 hover:bg-neel-800"
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="main-navigation"
          >
            <Menu className="size-5" />
          </button>
          <Wordmark subtitle={null} className="[&>span]:text-2xl" />
        </div>
        <main id="main" className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {isLoading ? (
            <div className="grid h-[60vh] place-items-center text-ink-500">
              <LoaderCircle className="size-6 animate-spin" aria-label="Loading your workspace" />
            </div>
          ) : (
            <DashboardErrorBoundary>{children}</DashboardErrorBoundary>
          )}
        </main>
      </div>
    </div>
  );
}
