'use client';

import { useState } from 'react';
import Link from 'next/link';
import { FooterSubscribeSchema } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';

/** Pincode-scoped batch alert subscription form in the global site footer. */
export function FooterSubscribeBar() {
  const { t } = useLocale();
  const [contact, setContact] = useState('');
  const [pincode, setPincode] = useState('');
  const [contactConsent, setContactConsent] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [msg, setMsg] = useState('');

  const onSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactConsent) {
      setStatus('error');
      setMsg(
        t(
          'Please confirm permission for Agahani to contact you about batches.',
          'कृपया बैच की जानकारी के लिए संपर्क की अनुमति दें।',
        ),
      );
      return;
    }

    const parsed = FooterSubscribeSchema.safeParse({
      contact: contact.trim(),
      pincode: pincode.trim(),
      whatsappConsent,
      website: honeypot,
    });
    if (!parsed.success) {
      setStatus('error');
      setMsg(
        parsed.error.issues[0]?.message ||
          t('Check your mobile/email and 6-digit pincode.', 'मोबाइल/ईमेल और 6 अंकों का पिनकोड जांचें।'),
      );
      return;
    }

    const cleanedMobile = parsed.data.contact
      .replace(/[\s()-]/g, '')
      .replace(/^(\+91|91|0)(?=[6-9]\d{9}$)/, '');
    const isMobile = /^[6-9]\d{9}$/.test(cleanedMobile);
    if (!isMobile) {
      // Honest check until dedicated email-only subscription table exists
      setStatus('error');
      setMsg(
        t(
          'Batch alerts currently arrive on WhatsApp/SMS — enter a 10-digit Indian mobile number, or email hello@agahani.in directly.',
          'बैच सूचनाएं अभी व्हाट्सऐप/SMS पर आती हैं — कृपया 10 अंकों का भारतीय मोबाइल नंबर डालें या hello@agahani.in पर लिखें।',
        ),
      );
      return;
    }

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
          name: 'Household subscriber',
          mobile: cleanedMobile,
          contactConsent: true,
          whatsappConsent: parsed.data.whatsappConsent,
          source: 'FOOTER_SUBSCRIBE',
          website: honeypot,
        }),
      });
      if (!res.ok) throw new Error('failed');
      setStatus('done');
      setMsg(
        t(
          'Subscribed. We will update you when fresh-milled batches open in your pincode.',
          'पंजीकरण हो गया। आपके पिनकोड में नए बैच आते ही हम आपको बताएंगे।',
        ),
      );
      setContact('');
      setPincode('');
      setContactConsent(false);
    } catch {
      setStatus('error');
      setMsg(
        t(
          'Could not save right now. Try again or message us on WhatsApp.',
          'अभी सहेजा नहीं जा सका। कृपया व्हाट्सऐप पर लिखें।',
        ),
      );
    }
  };

  return (
    <div className="rounded-xl border border-ink-200 bg-paper-50 p-5 sm:p-7">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-center">
        <div>
          <h2 className="font-display text-2xl text-neel-900">
            {t('Batch alerts by pincode', 'अपने पिनकोड के लिए बैच सूचना')}
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            {t(
              'Leave your 10-digit WhatsApp/mobile number and pincode to hear when a new lot is milled.',
              'नया बैच पीसे जाने पर सूचना पाने के लिए अपना 10 अंकों का व्हाट्सऐप/मोबाइल नंबर और पिनकोड दें।',
            )}
          </p>
        </div>

        <form onSubmit={onSubscribe} noValidate className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-[1fr_150px_auto]">
            <div>
              <label htmlFor="sub-contact" className="sr-only">
                {t('10-digit mobile number', '10 अंकों का मोबाइल नंबर')}
              </label>
              <input
                id="sub-contact"
                type="tel"
                inputMode="numeric"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder={t('10-digit WhatsApp / mobile', '10 अंकों का मोबाइल नंबर')}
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
          <label className="flex items-start gap-2 text-xs text-ink-700">
            <input
              type="checkbox"
              checked={contactConsent}
              onChange={(e) => setContactConsent(e.target.checked)}
              className="mt-0.5 size-4 rounded border-ink-300 text-neel-900"
            />
            <span>
              {t(
                'Agahani may contact me about new milling batches for this pincode.',
                'अगहनी इस पिनकोड के नए बैच के बारे में मुझसे संपर्क कर सकती है।',
              )}{' '}
              <Link href="/privacy" className="underline underline-offset-4">
                {t('Privacy notice', 'गोपनीयता सूचना')}
              </Link>
            </span>
          </label>
          <label className="flex items-start gap-2 text-xs text-ink-600">
            <input
              type="checkbox"
              checked={whatsappConsent}
              onChange={(e) => setWhatsappConsent(e.target.checked)}
              className="mt-0.5 size-4 rounded border-ink-300 text-neel-900"
            />
            <span>
              {t(
                'Send WhatsApp updates for new batches and offers (optional)',
                'नए बैच और ऑफ़र के लिए व्हाट्सऐप अपडेट भेजें (वैकल्पिक)',
              )}
            </span>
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
            <p
              role="status"
              className={`text-sm ${status === 'error' ? 'text-sindoor-700' : 'text-dhaan-700'}`}
            >
              {msg}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
