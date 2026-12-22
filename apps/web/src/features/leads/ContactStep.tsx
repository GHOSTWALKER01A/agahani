'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { SITE } from '@/core/config/site';
import { useLocale } from '@/core/i18n/locale-provider';

interface TurnstileGlobal {
  render: (
    el: HTMLElement,
    opts: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void },
  ) => string;
  remove?: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileGlobal;
  }
}

interface ContactStepProps {
  name: string;
  onNameChange: (v: string) => void;
  mobile: string;
  onMobileChange: (v: string) => void;
  email: string;
  onEmailChange: (v: string) => void;
  contactConsent: boolean;
  onContactConsentChange: (v: boolean) => void;
  whatsappConsent: boolean;
  onWhatsappConsentChange: (v: boolean) => void;
  honeypot: string;
  onHoneypotChange: (v: string) => void;
  onTurnstileToken: (token: string | null) => void;
  errors: Record<string, string>;
  serverError: string | null;
  submitting: boolean;
  onClose: () => void;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ContactStep({
  name,
  onNameChange,
  mobile,
  onMobileChange,
  email,
  onEmailChange,
  contactConsent,
  onContactConsentChange,
  whatsappConsent,
  onWhatsappConsentChange,
  honeypot,
  onHoneypotChange,
  onTurnstileToken,
  errors,
  serverError,
  submitting,
  onClose,
  onBack,
  onSubmit,
}: ContactStepProps) {
  const { t } = useLocale();
  const widgetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const siteKey = SITE.turnstileSiteKey;
    if (!siteKey || !widgetRef.current) return;

    let widgetId: string | null = null;
    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !widgetRef.current || !window.turnstile) return;
      widgetId = window.turnstile.render(widgetRef.current, {
        sitekey: siteKey,
        callback: (token) => onTurnstileToken(token),
        'expired-callback': () => onTurnstileToken(null),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[data-agahani-turnstile="1"]',
      );
      if (existing) {
        existing.addEventListener('load', mountWidget, { once: true });
      } else {
        const s = document.createElement('script');
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        s.async = true;
        s.defer = true;
        s.dataset.agahaniTurnstile = '1';
        s.addEventListener('load', mountWidget, { once: true });
        document.head.appendChild(s);
      }
    }

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile?.remove) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [onTurnstileToken]);

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-neel-900">
          {t('How do we reach you?', 'हम आपसे कैसे संपर्क करें?')}
        </h3>
        <p className="text-sm text-ink-600">
          {t(
            'We use WhatsApp to confirm your batch milling date and delivery slot.',
            'हम बैच की पिसाई तारीख और डिलीवरी स्लॉट बताने के लिए व्हाट्सऐप करेंगे।',
          )}
        </p>
      </div>

      <div>
        <label htmlFor="lead-name" className="block text-sm font-medium text-ink-900">
          {t('Your name', 'आपका नाम')}
        </label>
        <input
          id="lead-name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder={t('e.g. Priya Kumari', 'जैसे प्रिया कुमारी')}
          aria-invalid={Boolean(errors.name)}
          className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
        />
        {errors.name && <p className="mt-1 text-sm text-sindoor-700">{errors.name}</p>}
      </div>

      <div>
        <label htmlFor="lead-mobile" className="block text-sm font-medium text-ink-900">
          {t('10-digit WhatsApp / mobile number', '10 अंकों का व्हाट्सऐप / मोबाइल नंबर')}
        </label>
        <input
          id="lead-mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={mobile}
          onChange={(e) => onMobileChange(e.target.value)}
          placeholder="98765 43210"
          aria-invalid={Boolean(errors.mobile)}
          className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base tabular-nums text-ink-900 focus:border-neel-800 focus:outline-none"
        />
        {errors.mobile && <p className="mt-1 text-sm text-sindoor-700">{errors.mobile}</p>}
      </div>

      <div>
        <label htmlFor="lead-email" className="block text-sm font-medium text-ink-900">
          {t('Email (optional)', 'ईमेल (वैकल्पिक)')}
        </label>
        <input
          id="lead-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          aria-invalid={Boolean(errors.email)}
          className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
        />
        {errors.email && <p className="mt-1 text-sm text-sindoor-700">{errors.email}</p>}
      </div>

      <div className="space-y-3 rounded-lg border border-ink-200 bg-paper-50 p-3.5 text-sm">
        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={contactConsent}
            onChange={(e) => onContactConsentChange(e.target.checked)}
            className="mt-1 size-4 rounded border-ink-300 text-neel-900 focus:ring-haldi-500"
          />
          <span>
            {t(
              'Agahani may contact me about this request.',
              'अगहनी इस अनुरोध के लिए मुझसे संपर्क कर सकती है।',
            )}{' '}
            <Link
              href="/privacy"
              onClick={onClose}
              className="font-medium text-neel-900 underline underline-offset-4"
            >
              {t('Privacy notice', 'गोपनीयता सूचना')}
            </Link>
          </span>
        </label>
        {errors.contactConsent && (
          <p className="text-sm text-sindoor-700">{errors.contactConsent}</p>
        )}

        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={whatsappConsent}
            onChange={(e) => onWhatsappConsentChange(e.target.checked)}
            className="mt-1 size-4 rounded border-ink-300 text-neel-900 focus:ring-haldi-500"
          />
          <span className="text-ink-700">
            {t(
              'Send WhatsApp updates for new milling batches and offers (optional).',
              'नए बैच और ऑफ़र की जानकारी व्हाट्सऐप पर भेजें (वैकल्पिक)।',
            )}
          </span>
        </label>
      </div>

      {SITE.turnstileSiteKey && <div ref={widgetRef} className="pt-1" />}

      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={honeypot}
        onChange={(e) => onHoneypotChange(e.target.value)}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      {serverError && (
        <p
          role="alert"
          className="rounded-lg border border-sindoor-600/30 bg-sindoor-50 p-3 text-sm text-sindoor-700"
        >
          {serverError}
        </p>
      )}

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="h-12 rounded-lg border border-ink-300 px-5 text-sm font-medium text-ink-900 hover:bg-paper-100"
        >
          {t('Back', 'पीछे')}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="btn-press inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-haldi-500 px-5 text-base font-semibold text-neel-950 hover:bg-haldi-400 disabled:opacity-60"
        >
          {submitting
            ? t('Saving…', 'सहेजा जा रहा है…')
            : t('Save and get WhatsApp update', 'सहेजें और व्हाट्सऐप अपडेट पाएं')}
        </button>
      </div>
    </form>
  );
}
