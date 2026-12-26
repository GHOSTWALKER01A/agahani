'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { LeadSource, PublicProductSlug } from '@agahani/shared';
import { LocaleProvider, type Locale } from '@/core/i18n/locale-provider';
import { LeadPopup } from '@/features/leads/LeadPopup';

export interface PopupRequestOptions {
  prefillProduct?: PublicProductSlug;
  prefillPincode?: string;
  source?: LeadSource;
  initialStep?: 1 | 2 | 3;
}

interface SiteContextValue {
  openLeadPopup: (opts?: PopupRequestOptions) => void;
  closeLeadPopup: () => void;
}

const SiteContext = createContext<SiteContextValue>({
  openLeadPopup: () => undefined,
  closeLeadPopup: () => undefined,
});

export function useSiteActions() {
  return useContext(SiteContext);
}

const DISMISS_KEY = 'agahani_popup_dismissed_at';
const SUBMITTED_KEY = 'agahani_lead_submitted';
const SEVEN_DAYS_MS = 7 * 86_400_000;

export function SiteProvider({
  initialLocale = 'en',
  children,
}: {
  initialLocale?: Locale;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<PopupRequestOptions>({});
  const openerRef = useRef<HTMLElement | null>(null);
  const autoShownRef = useRef(false);

  const openLeadPopup = useCallback((nextOpts: PopupRequestOptions = {}) => {
    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpts(nextOpts);
    setOpen(true);
  }, []);

  const closeLeadPopup = useCallback(() => {
    setOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    requestAnimationFrame(() => {
      openerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (
      window.location.pathname.startsWith('/tests') ||
      window.location.pathname.startsWith('/privacy') ||
      window.location.pathname.startsWith('/call/')
    )
      return;
    try {
      if (window.localStorage.getItem(SUBMITTED_KEY) === 'true') return;
      const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
      if (dismissedAt && Date.now() - dismissedAt < SEVEN_DAYS_MS) return;
    } catch {
      // continue
    }

    const triggerOnce = () => {
      if (autoShownRef.current || open) return;
      // Asking for a pincode during the scroll film, or the moment it is skipped, would cut it off.
      // Wait until the visitor has moved half a screen past it.
      const film = document.querySelector('[data-scroll-film]')?.getBoundingClientRect();
      if (film && film.bottom > window.innerHeight * -0.5) return;
      autoShownRef.current = true;
      openLeadPopup({ source: 'POPUP' });
    };

    const timer = window.setTimeout(triggerOnce, 25_000);
    const onScroll = () => {
      const doc = document.documentElement;
      const ratio = (window.scrollY + window.innerHeight) / Math.max(1, doc.scrollHeight);
      if (ratio >= 0.5) triggerOnce();
    };
    const onMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 4 && window.innerWidth >= 1024) triggerOnce();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [open, openLeadPopup]);

  return (
    <LocaleProvider initialLocale={initialLocale}>
      <SiteContext.Provider value={{ openLeadPopup, closeLeadPopup }}>
        {children}
        <LeadPopup open={open} options={opts} onClose={closeLeadPopup} />
      </SiteContext.Provider>
    </LocaleProvider>
  );
}
