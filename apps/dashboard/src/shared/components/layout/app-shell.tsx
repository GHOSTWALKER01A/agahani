'use client';

import { useState, type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { useSession, useSessionUser } from '@/core/api/queries';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { Sidebar } from './sidebar';
import { Wordmark } from './wordmark';

/**
 * Renders the screen only once the session has loaded, so every screen can rely on the signed-in
 * user (role checks never flash the wrong state). If /auth/me fails, the boundary shows why instead
 * of the dashboard rendering as if the person were a read-only viewer.
 */
function SessionGate({ children }: { children: ReactNode }) {
  useSessionUser();
  return children;
}

export function AppShell({ children }: { children: ReactNode }) {
  // The chrome renders straight away; the sidebar fills in its user block when the session loads.
  const { data: user } = useSession();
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
          <QueryBoundary fallback={<PageSkeleton />}>
            <SessionGate>{children}</SessionGate>
          </QueryBoundary>
        </main>
      </div>
    </div>
  );
}
