'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { whatsappUrl } from '@/core/config/site';
import { useLocale } from '@/core/i18n/locale-provider';
import { useSiteActions } from '@/core/api/site-provider';
import { IconClose, IconMenu, IconPin, IconWhatsApp } from './Icons';
import { MithilaBand } from './MithilaBand';

const BAR_DISMISS_KEY = 'agahani_bar_dismissed_at';
const SEVEN_DAYS_MS = 7 * 86_400_000;

export function SiteHeader() {
  const pathname = usePathname();
  const { locale, setLocale, t } = useLocale();
  const { openLeadPopup } = useSiteActions();

  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [compact, setCompact] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    try {
      const dismissedAt = Number(window.localStorage.getItem(BAR_DISMISS_KEY) || '0');
      if (dismissedAt && Date.now() - dismissedAt < SEVEN_DAYS_MS) {
        setShowAnnouncement(false);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 80);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const dismissAnnouncement = () => {
    setShowAnnouncement(false);
    try {
      window.localStorage.setItem(BAR_DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  const navItems = [
    {
      href: '/#our-farmers',
      label: t('Our farmers', 'हमारे किसान'),
      active: pathname === '/farmers',
    },
    { href: '/#products', label: t('Products and prices', 'अनाज और दाम'), active: false },
    { href: '/tests', label: t('Tests', 'लैब जांच'), active: pathname.startsWith('/tests') },
    { href: '/#packaging', label: t('Packaging', 'पैकिंग'), active: false },
    { href: '/#stores', label: t('Stores', 'स्टोर'), active: false },
  ];

  const waHref = whatsappUrl(
    t('Namaste, I want to know about Agahani', 'नमस्ते, मैं अगहनी के बारे में जानना चाहता/चाहती हूँ'),
  );

  return (
    <>
      <a href="#main-content" className="skip-link">
        {t('Skip to content', 'मुख्य सामग्री पर जाएं')}
      </a>

      {showAnnouncement && (
        <div data-site-announcement className="bg-neel-950 text-haldi-400">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-sm sm:px-6">
            <button
              type="button"
              onClick={() => openLeadPopup({ initialStep: 1, source: 'POPUP' })}
              className="flex flex-1 items-center justify-center gap-2 text-left sm:text-center hover:underline underline-offset-4"
            >
              <IconPin className="size-4 shrink-0 text-haldi-400" />
              <span>
                {t(
                  'Now delivering in Kadma, Sonari and Bistupur, Jamshedpur. Check your pincode',
                  'अब कदमा, सोनारी और बिष्टुपुर, जमशेदपुर में डिलीवरी। अपना पिनकोड जांचें',
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={dismissAnnouncement}
              aria-label={t('Dismiss delivery announcement', 'घोषणा बंद करें')}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded text-neel-200 hover:bg-neel-800 hover:text-white"
            >
              <IconClose className="size-4" />
            </button>
          </div>
        </div>
      )}

      <header data-site-header className="sticky top-0 z-40 bg-neel-900 text-white shadow-sm">
        <div
          className={`mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 transition-[height] duration-150 sm:px-6 ${
            compact ? 'h-14' : 'h-[72px]'
          }`}
        >
          <Link
            href="/#top"
            className="flex shrink-0 items-baseline gap-2.5"
            aria-label={t('Agahani home', 'अगहनी होम')}
          >
            <span lang="hi" className="font-display text-3xl leading-none text-haldi-400">
              अगहनी
            </span>
            <span className="text-sm font-medium tracking-wide text-neel-100">Agahani</span>
          </Link>

          <nav
            aria-label={t('Main navigation', 'मुख्य नेविगेशन')}
            className="hidden items-center gap-6 lg:flex"
          >
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                className={`relative whitespace-nowrap text-[15px] font-medium transition-colors hover:text-white ${
                  item.active ? 'text-haldi-400' : 'text-neel-100'
                }`}
              >
                {item.label}
                {item.active && (
                  <span
                    className="absolute right-0 -bottom-1.5 left-0 h-0.5 bg-haldi-400"
                    aria-hidden="true"
                  />
                )}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div
              role="group"
              aria-label={t('Language switch', 'भाषा चुनें')}
              className="inline-flex h-9 items-center rounded-md border border-neel-700 bg-neel-950/60 p-0.5 text-xs font-medium"
            >
              <button
                type="button"
                onClick={() => setLocale('hi')}
                aria-pressed={locale === 'hi'}
                className={`rounded px-2 py-1 transition-colors ${
                  locale === 'hi'
                    ? 'bg-haldi-500 text-neel-950 font-semibold'
                    : 'text-neel-100 hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                aria-pressed={locale === 'en'}
                className={`rounded px-2 py-1 transition-colors ${
                  locale === 'en'
                    ? 'bg-haldi-500 text-neel-950 font-semibold'
                    : 'text-neel-100 hover:text-white'
                }`}
              >
                English
              </button>
            </div>

            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              aria-label={t('Chat on WhatsApp', 'व्हाट्सऐप पर बात करें')}
              className="hidden size-10 items-center justify-center rounded-md border border-neel-700 text-neel-100 hover:bg-neel-800 hover:text-white sm:inline-flex"
            >
              <IconWhatsApp className="size-5" />
            </a>

            <button
              type="button"
              onClick={() => openLeadPopup({ initialStep: 1, source: 'POPUP' })}
              className="btn-press hidden h-10 items-center rounded-md bg-haldi-500 px-4 text-sm font-semibold text-neel-950 hover:bg-haldi-400 md:inline-flex"
            >
              {t('Get Agahani delivered', 'अगहनी घर मँगवाएं')}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? t('Close menu', 'मेनू बंद करें') : t('Open menu', 'मेनू खोलें')}
              className="inline-flex size-11 items-center justify-center rounded-md text-neel-100 hover:bg-neel-800 hover:text-white lg:hidden"
            >
              {menuOpen ? <IconClose className="size-6" /> : <IconMenu className="size-6" />}
            </button>
          </div>
        </div>
        <MithilaBand />
      </header>

      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('Mobile navigation', 'मोबाइल मेनू')}
          className="fixed inset-0 z-50 flex flex-col bg-neel-900 text-white lg:hidden"
        >
          <div className="flex h-16 items-center justify-between border-b border-neel-800 px-4">
            <span lang="hi" className="font-display text-3xl text-haldi-400">
              अगहनी
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label={t('Close menu', 'मेनू बंद करें')}
              className="inline-flex size-11 items-center justify-center rounded-md text-neel-100 hover:bg-neel-800"
            >
              <IconClose className="size-6" />
            </button>
          </div>
          <nav className="flex flex-1 flex-col justify-center gap-2 px-6">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="flex h-14 items-center border-b border-neel-800 text-xl font-medium text-white hover:text-haldi-400"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/farmers"
              onClick={() => setMenuOpen(false)}
              className="flex h-14 items-center border-b border-neel-800 text-xl font-medium text-neel-100 hover:text-haldi-400"
            >
              {t('All farmer stories', 'सभी किसानों की कहानियाँ')}
            </Link>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openLeadPopup({ initialStep: 1, source: 'POPUP' });
                }}
                className="h-12 w-full rounded-lg bg-haldi-500 text-base font-semibold text-neel-950"
              >
                {t('Get Agahani delivered', 'अगहनी घर मँगवाएं')}
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-neel-700 text-base font-medium text-white"
              >
                <IconWhatsApp className="size-5 text-haldi-400" />
                <span>{t('Message on WhatsApp', 'व्हाट्सऐप पर लिखें')}</span>
              </a>
            </div>
          </nav>
        </div>
      )}

      <div
        data-site-actions
        // Not during a call: its buttons sit where the thumb rests, and one of them opens another app.
        hidden={pathname.startsWith('/call/')}
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-ink-200 bg-white/95 px-3 py-2 backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => openLeadPopup({ initialStep: 1, source: 'POPUP' })}
            className="btn-press inline-flex h-11 items-center justify-center rounded-lg bg-haldi-500 px-3 text-sm font-semibold text-neel-950"
          >
            {t('Check delivery', 'डिलीवरी जांचें')}
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="btn-press inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-neel-900 bg-neel-900 px-3 text-sm font-medium text-white"
          >
            <IconWhatsApp className="size-4 text-haldi-400" />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </>
  );
}
