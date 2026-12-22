'use client';

import { useState, type FormEvent } from 'react';
import type { ServiceabilityResult } from '@agahani/shared';
import { checkPincodeServiceability } from '@/core/api/public-api';
import { useSiteActions } from '@/core/api/site-provider';
import { useLocale } from '@/core/i18n/locale-provider';
import { IconArrowRight, IconPin } from '@/shared/components/Icons';

export function PincodeCheckerCard() {
  const { locale, t } = useLocale();
  const { openLeadPopup } = useSiteActions();
  const [pincode, setPincode] = useState('');
  const [pinResult, setPinResult] = useState<ServiceabilityResult | null>(null);
  const [pinChecking, setPinChecking] = useState(false);

  const checkPincode = async (e: FormEvent) => {
    e.preventDefault();
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) return;
    setPinChecking(true);
    try {
      const data = await checkPincodeServiceability(clean);
      setPinResult(data);
    } finally {
      setPinChecking(false);
    }
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-ink-200 bg-white p-5 sm:p-6">
      <div>
        <h3 className="text-xl font-semibold text-neel-900">
          {t('Where we deliver', 'जहाँ हम डिलीवरी करते हैं')}
        </h3>
        <p className="mt-1 text-sm text-ink-600">
          {t(
            'Currently serving Jamshedpur’s Kadma–Sonari corridor on fixed days set by operations.',
            'अभी जमशेदपुर के कदमा–सोनारी क्षेत्र में तय दिनों पर डिलीवरी की जा रही है।',
          )}
        </p>

        <div className="mt-4 rounded-xl border border-ink-100 bg-paper-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs">
            <span className="font-semibold text-neel-900">
              {t('Jamshedpur delivery zones', 'जमशेदपुर डिलीवरी क्षेत्र')}
            </span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-dhaan-700">
                <span className="size-2.5 rounded-full bg-dhaan-600" />
                {t('Live', 'चालू')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-haldi-700">
                <span className="size-2.5 rounded-full border-2 border-haldi-500 bg-white" />
                {t('Coming soon', 'जल्द शुरू')}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              {
                locality: t('Kadma', 'कदमा'),
                pin: '831005',
                live: true,
                days: t('Tue & Fri', 'मंगल, शुक्र'),
                min: '₹250',
              },
              {
                locality: t('Sonari', 'सोनारी'),
                pin: '831011',
                live: true,
                days: t('Tue & Fri', 'मंगल, शुक्र'),
                min: '₹250',
              },
              {
                locality: t('Bistupur', 'बिष्टुपुर'),
                pin: '831001',
                live: false,
                days: t('Opening next', 'अगला क्षेत्र'),
                min: '—',
              },
            ].map((z) => (
              <div
                key={z.pin}
                className={`rounded-lg border p-3.5 ${
                  z.live
                    ? 'border-dhaan-200 bg-dhaan-50/70'
                    : 'border-dashed border-haldi-500 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink-900">{z.locality}</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      z.live ? 'bg-dhaan-600 text-white' : 'bg-haldi-100 text-haldi-700'
                    }`}
                  >
                    {z.live ? t('Live', 'चालू') : t('Soon', 'जल्द')}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-ink-700 tabular-nums">{z.pin}</p>
                <p className="mt-1 text-xs text-ink-600">
                  {z.days} · Min {z.min}
                </p>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={checkPincode} className="mt-5">
          <label htmlFor="area-pincode" className="block text-sm font-semibold text-neel-900">
            {t('Check your 6-digit pincode', 'अपना 6 अंकों का पिनकोड जांचें')}
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="area-pincode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="831011"
              className="h-12 w-full rounded-lg border border-ink-300 bg-white px-3.5 text-base text-ink-900 tabular-nums placeholder:text-ink-500 focus:border-neel-800 focus:outline-none"
            />
            <button
              type="submit"
              disabled={pincode.length !== 6 || pinChecking}
              className="btn-press inline-flex h-12 shrink-0 items-center gap-1.5 rounded-lg bg-neel-900 px-5 text-sm font-semibold text-white hover:bg-neel-800 disabled:opacity-50"
            >
              <IconPin className="size-4 text-haldi-400" />
              <span>{pinChecking ? t('Checking…', 'जांच…') : t('Check', 'जांचें')}</span>
            </button>
          </div>
        </form>
      </div>

      {pinResult ? (
        <div
          role="status"
          className={`mt-5 rounded-xl border p-4 ${
            pinResult.serviceable ? 'border-dhaan-200 bg-dhaan-50' : 'border-haldi-200 bg-haldi-50'
          }`}
        >
          <p className="text-sm font-semibold text-ink-900">
            {locale === 'hi' ? pinResult.messageHi : pinResult.messageEn}
          </p>
          <div className="mt-3">
            <button
              type="button"
              onClick={() =>
                openLeadPopup({
                  prefillPincode: pinResult.pincode,
                  initialStep: pinResult.serviceable ? 2 : 1,
                  source: pinResult.serviceable ? 'POPUP' : 'WAITLIST',
                })
              }
              className="btn-press inline-flex h-10 items-center gap-1.5 rounded-lg bg-haldi-500 px-4 text-sm font-semibold text-neel-950 hover:bg-haldi-400"
            >
              <span>
                {pinResult.serviceable
                  ? t('Order for this pincode', 'इस पिनकोड के लिए ऑर्डर करें')
                  : t('Leave details for waitlist', 'प्रतीक्षा सूची में जुड़ें')}
              </span>
              <IconArrowRight className="size-4" />
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-5 text-xs text-ink-500">
          {t(
            'Try 831005 (Kadma), 831011 (Sonari), 831001 (Bistupur) or any 6-digit pincode.',
            'उदाहरण: 831005 (कदमा), 831011 (सोनारी), 831001 (बिष्टुपुर) या अपना पिनकोड डालें।',
          )}
        </p>
      )}
    </div>
  );
}
