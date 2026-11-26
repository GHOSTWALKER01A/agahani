'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FooterSubscribeSchema } from '@agahani/shared';
import { SITE, whatsappUrl } from '@/lib/content';
import { useLocale } from '@/lib/i18n';
import { useSiteActions } from '@/components/site-provider';
import { MithilaBand } from '@/components/mithila-band';
import { IconClose, IconMenu, IconPin, IconWhatsApp } from '@/components/icons';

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
    const onScroll = () => {
      setCompact(window.scrollY > 80);
    };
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
    { href: '/#our-farmers', label: t('Our farmers', 'हमारे किसान'), active: pathname === '/farmers' },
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

      {/* Announcement bar: scrolls away cleanly */}
      {showAnnouncement && (
        <div className="bg-neel-950 text-haldi-400">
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

      {/* Sticky main header: shrinks from 72px to 56px past 80px scroll */}
      <header className="sticky top-0 z-40 bg-neel-900 text-white shadow-sm">
        <div
          className={`mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 transition-[height] duration-150 sm:px-6 ${
            compact ? 'h-14' : 'h-[72px]'
          }`}
        >
          <Link href="/#top" className="flex items-baseline gap-2.5 shrink-0" aria-label={t('Agahani home', 'अगहनी होम')}>
            <span lang="hi" className="font-display text-3xl leading-none text-haldi-400">
              अगहनी
            </span>
            <span className="text-sm font-medium tracking-wide text-neel-100">Agahani</span>
          </Link>

          <nav aria-label={t('Main navigation', 'मुख्य नेविगेशन')} className="hidden items-center gap-6 lg:flex">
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
                {item.active && <span className="absolute right-0 -bottom-1.5 left-0 h-0.5 bg-haldi-400" aria-hidden="true" />}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Hindi / English switcher */}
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
                  locale === 'hi' ? 'bg-haldi-500 text-neel-950 font-semibold' : 'text-neel-100 hover:text-white'
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                aria-pressed={locale === 'en'}
                className={`rounded px-2 py-1 transition-colors ${
                  locale === 'en' ? 'bg-haldi-500 text-neel-950 font-semibold' : 'text-neel-100 hover:text-white'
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

      {/* Full-screen mobile navigation sheet */}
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

      {/* Fixed mobile bottom bar: Check delivery + WhatsApp */}
      <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-ink-200 bg-white/95 px-3 py-2 backdrop-blur-sm md:hidden">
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

export function SiteFooter() {
  const { t } = useLocale();
  const [contact, setContact] = useState('');
  const [pincode, setPincode] = useState('');
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [msg, setMsg] = useState('');

  const onSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = FooterSubscribeSchema.safeParse({
      contact: contact.trim(),
      pincode: pincode.trim(),
      whatsappConsent,
      website: honeypot,
    });
    if (!parsed.success) {
      setStatus('error');
      setMsg(parsed.error.issues[0]?.message || t('Check your mobile/email and 6-digit pincode.', 'मोबाइल/ईमेल और 6 अंकों का पिनकोड जांचें।'));
      return;
    }

    const cleanedMobile = parsed.data.contact.replace(/[\s()-]/g, '').replace(/^(\+91|91|0)(?=[6-9]\d{9}$)/, '');
    const isMobile = /^[6-9]\d{9}$/.test(cleanedMobile);

    setStatus('sending');
    setMsg('');

    try {
      const res = await fetch('/backend/public/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pincode: parsed.data.pincode,
          locality: parsed.data.pincode,
          products: [{ slug: 'everyday-rice', monthlyQuantity: 5, unit: 'kg' }],
          name: isMobile ? 'Household subscriber' : parsed.data.contact.split('@')[0] || 'Subscriber',
          mobile: isMobile ? cleanedMobile : '9000000000',
          email: isMobile ? undefined : parsed.data.contact,
          contactConsent: true,
          whatsappConsent: parsed.data.whatsappConsent,
          source: 'FOOTER_SUBSCRIBE',
          website: honeypot,
        }),
      });
      if (!res.ok) throw new Error('failed');
      setStatus('done');
      setMsg(t('Subscribed. We will update you when fresh-milled batches open in your pincode.', 'पंजीकरण हो गया। आपके पिनकोड में नए बैच आते ही हम आपको बताएंगे।'));
      setContact('');
      setPincode('');
    } catch {
      setStatus('error');
      setMsg(t('Could not save right now. Try again or message us on WhatsApp.', 'अभी सहेजा नहीं जा सका। कृपया व्हाट्सऐप पर लिखें।'));
    }
  };

  return (
    <footer className="border-t border-ink-200 bg-white text-ink-700 pb-20 md:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        {/* Subscribe bar */}
        <div className="rounded-xl border border-ink-200 bg-paper-50 p-5 sm:p-7">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-center">
            <div>
              <h2 className="font-display text-2xl text-neel-900">
                {t('Batch alerts by pincode', 'अपने पिनकोड के लिए बैच सूचना')}
              </h2>
              <p className="mt-1 text-sm text-ink-600">
                {t(
                  'Leave your WhatsApp number or email and pincode to hear when a new lot is milled.',
                  'नया बैच पीसे जाने पर सूचना पाने के लिए अपना मोबाइल/ईमेल और पिनकोड दें।',
                )}
              </p>
            </div>

            <form onSubmit={onSubscribe} noValidate className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-[1fr_150px_auto]">
                <div>
                  <label htmlFor="sub-contact" className="sr-only">
                    {t('Mobile or email', 'मोबाइल या ईमेल')}
                  </label>
                  <input
                    id="sub-contact"
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={t('10-digit mobile or email', '10 अंकों का मोबाइल या ईमेल')}
                    className="h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 placeholder:text-ink-500 focus:border-neel-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="sub-pin" className="sr-only">
                    {t('Pincode', 'पिनकोड')}
                  </label>
                  <input
                    id="sub-pin"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder={t('Pincode', 'पिनकोड')}
                    className="h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base tabular-nums text-ink-900 placeholder:text-ink-500 focus:border-neel-800 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={status === 'sending'}
                  className="btn-press h-11 rounded-lg bg-neel-900 px-5 text-sm font-semibold text-white hover:bg-neel-800 disabled:opacity-60"
                >
                  {status === 'sending' ? t('Saving…', 'सहेजें…') : t('Subscribe', 'जुड़ें')}
                </button>
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-600">
                <input
                  type="checkbox"
                  checked={whatsappConsent}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  className="size-4 rounded border-ink-300 text-neel-900"
                />
                <span>{t('Send WhatsApp updates for new batches and offers', 'नए बैच और ऑफ़र के लिए व्हाट्सऐप अपडेट भेजें')}</span>
              </label>
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="absolute -left-[9999px] h-0 w-0 opacity-0"
              />
              {msg && (
                <p role="status" className={`text-sm ${status === 'error' ? 'text-sindoor-700' : 'text-dhaan-700'}`}>
                  {msg}
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Directory */}
        <div className="mt-10 grid gap-8 border-t border-ink-200 pt-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p lang="hi" className="font-display text-3xl text-neel-900">
              अगहनी
            </p>
            <p className="mt-2 text-sm text-ink-600">
              {t(
                'Staples sourced from partner FPOs in Bihar and Jharkhand, milled in small batches and dated on the front of every pack.',
                'बिहार और झारखंड के किसान समूहों से खरीदे गए अनाज और दालें, छोटे बैच में पिसाई और हर पैकेट पर स्पष्ट तारीख।',
              )}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-neel-900">{t('Explore', 'मुख्य पृष्ठ')}</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/farmers" className="hover:text-neel-900 hover:underline underline-offset-4">{t('All farmer stories', 'सभी किसान कहानियाँ')}</Link></li>
              <li><Link href="/tests" className="hover:text-neel-900 hover:underline underline-offset-4">{t('Batch lab reports (/tests)', 'बैच लैब रिपोर्ट (/tests)')}</Link></li>
              <li><Link href="/#products" className="hover:text-neel-900 hover:underline underline-offset-4">{t('Products and prices', 'अनाज और दाम')}</Link></li>
              <li><Link href="/#packaging" className="hover:text-neel-900 hover:underline underline-offset-4">{t('Know your pack', 'पैकेट को जानें')}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-neel-900">{t('Stores & Kitchen', 'स्टोर और रसोई')}</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>{t('Kadma Market Road, Jamshedpur 831005', 'कदमा मार्केट रोड, जमशेदपुर 831005')}</li>
              <li>{t('Sonari Main Road, Jamshedpur 831011', 'सोनारी मेन रोड, जमशेदपुर 831011')}</li>
              <li><Link href="/recipes/litti-chokha" className="hover:text-neel-900 hover:underline underline-offset-4">{t('Cook with Agahani', 'अगहनी रसोई')}</Link></li>
              <li><Link href="/#partner" className="hover:text-neel-900 hover:underline underline-offset-4">{t('Sell with us (FPOs)', 'हमारे साथ बेचें (एफपीओ)')}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-neel-900">{t('Compliance & Contact', 'लाइसेंस और संपर्क')}</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a href={`mailto:${SITE.email}`} className="hover:text-neel-900 hover:underline underline-offset-4">{SITE.email}</a></li>
              {SITE.phone && <li><a href={`tel:${SITE.phone}`} className="hover:text-neel-900">{SITE.phone}</a></li>}
              <li><Link href="/privacy" className="hover:text-neel-900 hover:underline underline-offset-4">{t('Privacy notice (DPDP)', 'गोपनीयता सूचना')}</Link></li>
              {SITE.fssai && <li className="tabular-nums text-xs text-ink-600">FSSAI Lic. No. {SITE.fssai}</li>}
              {SITE.eprReg && <li className="tabular-nums text-xs text-ink-600">EPR Plastic Reg. {SITE.eprReg}</li>}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-ink-200 pt-6 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {SITE.legalName}. {t('Jamshedpur, Jharkhand.', 'जमशेदपुर, झारखंड।')}</p>
          <p>{t('State map outlines derived from DataMeet India (CC BY 4.0).', 'राज्य मानचित्र सीमाएं DataMeet India (CC BY 4.0) पर आधारित।')}</p>
        </div>
      </div>
    </footer>
  );
}
