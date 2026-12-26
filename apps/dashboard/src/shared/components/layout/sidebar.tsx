'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Compass,
  FileSpreadsheet,
  Globe,
  HandHeart,
  Handshake,
  Inbox,
  LayoutDashboard,
  LogOut,
  Scale,
  Send,
  Settings,
  Store,
  UserCog,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import { humanize, type SessionUser } from '@agahani/shared';
import { toast } from 'sonner';
import { api, describeError } from '@/core/api/client';
import { cn } from '@/core/utils/cn';
import { MithilaBorder } from './mithila';
import { Wordmark } from './wordmark';

const NAV = [
  {
    group: 'Network',
    items: [
      { href: '/', label: 'Home map', icon: LayoutDashboard },
      { href: '/workspace', label: 'Workspace & Excel', icon: FileSpreadsheet },
      { href: '/farmers', label: 'Farmers', icon: Users },
      { href: '/fpos', label: 'FPOs', icon: Handshake },
      { href: '/stores', label: 'Stores', icon: Store },
      { href: '/insights', label: 'Insights', icon: Compass },
    ],
  },
  {
    group: 'Operations',
    items: [
      { href: '/requests', label: 'Requests', icon: Inbox },
      { href: '/broadcasts', label: 'Broadcasts', icon: Send },
      { href: '/assistance', label: 'Assistance audit', icon: HandHeart },
      { href: '/procurement', label: 'Procurement', icon: Scale },
      { href: '/resources', label: 'Resource audit', icon: Wheat },
      { href: '/leads', label: 'Leads & Web', icon: Globe },
    ],
  },
  {
    group: 'Admin',
    items: [
      { href: '/team', label: 'Team', icon: UserCog },
      { href: '/settings', label: 'Settings', icon: Settings },
    ],
  },
] as const;

const DESKTOP = '(min-width: 1024px)'; // Tailwind `lg`, where the sidebar is always shown.
const subscribeDesktop = (cb: () => void) => {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

/** True at the `lg` breakpoint and up. The server assumes desktop (nothing inert). */
function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}

export function Sidebar({
  user,
  open,
  onClose,
}: {
  user?: SessionUser;
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const isDesktop = useIsDesktop();
  const closeRef = useRef<HTMLButtonElement>(null);
  // Off-canvas on mobile: keep the hidden drawer out of the tab order and the accessibility tree.
  const hidden = !open && !isDesktop;

  // Move focus into the drawer when it opens, and back to where it was when it closes.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => previous?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const signOut = async () => {
    try {
      await api.post('/auth/logout');
    } catch (err) {
      // Still signed in: say so, rather than show the login page and leave the session open.
      toast.error(`You are still signed in. ${describeError(err)}`);
      return;
    }
    window.location.href = '/login';
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-neel-950/50 lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 bg-neel-900 text-neel-100 transition-transform lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Main navigation"
        id="main-navigation"
        inert={hidden}
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between px-5 pt-6 pb-5">
            <Link href="/" onClick={onClose}>
              <Wordmark />
            </Link>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="rounded p-1 text-neel-200 hover:bg-neel-800 lg:hidden"
              aria-label="Close menu"
            >
              <X className="size-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4">
            {NAV.map((section) => (
              <div key={section.group}>
                <p className="px-2.5 pb-1.5 text-[13px] text-neel-300">{section.group}</p>
                <ul className="space-y-0.5">
                  {section.items.map(({ href, label, icon: Icon }) => {
                    const active = isActive(href);
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          onClick={onClose}
                          aria-current={active ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-3 rounded-md px-2.5 py-2 text-[15px] transition-colors',
                            active
                              ? 'bg-neel-800 text-white shadow-[inset_3px_0_0_var(--color-haldi-500)]'
                              : 'text-neel-100 hover:bg-neel-800/60 hover:text-white',
                          )}
                        >
                          <Icon
                            className={cn(
                              'size-[18px]',
                              active ? 'text-haldi-400' : 'text-neel-300',
                            )}
                            aria-hidden
                          />
                          {label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="border-t border-neel-800 px-5 py-4">
            {user && (
              <>
                <p className="truncate text-[15px] font-medium text-white">{user.name}</p>
                <p className="truncate text-[13px] text-neel-300">
                  {humanize(user.role)}, {user.email}
                </p>
              </>
            )}
            <button
              type="button"
              onClick={signOut}
              className="mt-3 inline-flex items-center gap-2 text-sm text-neel-200 hover:text-white"
            >
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </div>
        </div>
        <MithilaBorder className="shrink-0" />
      </aside>
    </>
  );
}
