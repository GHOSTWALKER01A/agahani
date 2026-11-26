'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CreateLeadSchema,
  DELIVERY_FREQUENCIES,
  type CreateLeadResponse,
  type DeliveryFrequency,
  type PublicProductSlug,
  type ServiceabilityResult,
} from '@agahani/shared';
import { LOCAL_DELIVERY_ZONES } from '@/lib/api';
import { PRODUCT_CATALOG, SITE } from '@/lib/content';
import { useLocale } from '@/lib/i18n';
import type { PopupRequestOptions } from '@/components/site-provider';
import { IconArrowRight, IconCheck, IconClose, IconLocate, IconShieldCheck } from '@/components/icons';

interface LeadPopupProps {
  open: boolean;
  options: PopupRequestOptions;
  onClose: () => void;
}

const SUBMITTED_KEY = 'agahani_lead_submitted';
const SUBMIT_COUNT_KEY = 'agahani_lead_submit_count';

function inferCityStateFromPincode(pin: string): { city: string; state: string } {
  if (pin.startsWith('831')) return { city: 'Jamshedpur', state: 'Jharkhand' };
  if (pin.startsWith('834')) return { city: 'Ranchi', state: 'Jharkhand' };
  if (pin.startsWith('82')) return { city: 'Dhanbad / Palamu', state: 'Jharkhand' };
  if (pin.startsWith('813') || pin.startsWith('812')) return { city: 'Bhagalpur', state: 'Bihar' };
  if (pin.startsWith('846') || pin.startsWith('847')) return { city: 'Darbhanga / Madhubani', state: 'Bihar' };
  if (pin.startsWith('80')) return { city: 'Patna', state: 'Bihar' };
  if (pin.startsWith('81') || pin.startsWith('82') || pin.startsWith('83')) return { city: '', state: 'Jharkhand' };
  if (pin.startsWith('84') || pin.startsWith('85')) return { city: '', state: 'Bihar' };
  return { city: '', state: '' };
}

export function LeadPopup({ open, options, onClose }: LeadPopupProps) {
  const { locale, t } = useLocale();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [pincode, setPincode] = useState('');
  const [serviceability, setServiceability] = useState<ServiceabilityResult | null>(null);
  const [checkingPin, setCheckingPin] = useState(false);
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [locality, setLocality] = useState('');
  const [customLocality, setCustomLocality] = useState('');
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('');

  const [selectedProducts, setSelectedProducts] = useState<Record<string, { qty: string; unit: 'kg' | 'packs' }>>({
    'everyday-rice': { qty: '5', unit: 'kg' },
  });
  const [frequency, setFrequency] = useState<DeliveryFrequency>('MONTHLY');
  const [note, setNote] = useState('');

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [contactConsent, setContactConsent] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CreateLeadResponse | null>(null);
  const [funnelEvents, setFunnelEvents] = useState<string[]>([]);
  const [needsTurnstile, setNeedsTurnstile] = useState(false);
  const idempotencyKeyRef = useRef<string>('');

  const recordFunnel = (event: string) => {
    setFunnelEvents((prev) => (prev.includes(event) ? prev : [...prev, event]));
  };

  // Sync incoming prefill options whenever opened
  useEffect(() => {
    if (!open) return;
    idempotencyKeyRef.current =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `lead-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    setErrors({});
    setServerError(null);
    setResult(null);
    setStep(options.initialStep ?? 1);
    recordFunnel('popup_shown');

    if (options.prefillPincode) {
      setPincode(options.prefillPincode);
    }
    if (options.prefillProduct) {
      setSelectedProducts((prev) => ({
        ...prev,
        [options.prefillProduct!]: prev[options.prefillProduct!] ?? { qty: '2', unit: 'packs' },
      }));
    }
    try {
      const count = Number(window.localStorage.getItem(SUBMIT_COUNT_KEY) || '0');
      setNeedsTurnstile(count >= 2 && Boolean(SITE.turnstileSiteKey));
    } catch {
      setNeedsTurnstile(false);
    }
  }, [open, options]);

  // Move focus into dialog and trap Tab + Escape while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]), textarea:not([disabled])',
        );
        if (!focusables.length) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  // Live pincode serviceability lookup
  useEffect(() => {
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setServiceability(null);
      return;
    }

    let cancelled = false;
    setCheckingPin(true);
    const inferred = inferCityStateFromPincode(clean);

    fetch(`/backend/public/serviceability?pincode=${clean}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('offline'))))
      .then((data: ServiceabilityResult) => {
        if (cancelled) return;
        setServiceability(data);
        setCity(data.city || inferred.city);
        setStateName(data.state || inferred.state);
        if (data.localities.length > 0) {
          setLocality(data.localities[0]!);
        }
        recordFunnel(`pincode_checked:${clean}:${data.status}`);
      })
      .catch(() => {
        if (cancelled) return;
        const local = LOCAL_DELIVERY_ZONES[clean] ?? {
          pincode: clean,
          serviceable: false,
          status: 'WAITLIST' as const,
          city: inferred.city,
          state: inferred.state,
          locality: null,
          localities: [],
          deliveryDays: [],
          nextDeliveryDay: null,
          orderCutoff: null,
          minimumOrderInr: null,
          deliveryFeeInr: null,
          messageEn: `We’re not in ${clean} yet. Leave your details and we’ll tell you the day we arrive.`,
          messageHi: `हम अभी ${clean} में नहीं पहुंचे हैं। अपना विवरण छोड़ें, शुरू होते ही हम आपको बताएंगे।`,
        };
        setServiceability(local);
        setCity(local.city || inferred.city);
        setStateName(local.state || inferred.state);
        if (local.localities.length > 0) setLocality(local.localities[0]!);
        recordFunnel(`pincode_checked:${clean}:${local.status}`);
      })
      .finally(() => {
        if (!cancelled) setCheckingPin(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pincode]);

  if (!open) return null;

  const resolvedLocality = locality === '__other__' ? customLocality.trim() : locality.trim() || customLocality.trim();

  const requestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus(t('Location is unavailable in this browser.', 'इस ब्राउज़र में लोकेशन उपलब्ध नहीं है।'));
      return;
    }
    setGpsStatus(t('Reading your location…', 'लोकेशन प्राप्त की जा रही है…'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) });
        setGpsStatus(t('GPS point attached.', 'जीपीएस लोकेशन जुड़ गई है।'));
      },
      () => {
        setGpsStatus(t('Could not read GPS — enter your locality below.', 'जीपीएस नहीं मिल सका — नीचे अपना मोहल्ला लिखें।'));
      },
      { timeout: 8000 },
    );
  };

  const toggleProduct = (slug: PublicProductSlug) => {
    setSelectedProducts((prev) => {
      const next = { ...prev };
      if (next[slug]) {
        delete next[slug];
      } else {
        const meta = PRODUCT_CATALOG.find((p) => p.slug === slug);
        next[slug] = { qty: meta && meta.packSizeKg >= 1 ? String(meta.packSizeKg) : '1', unit: meta && meta.packSizeKg >= 1 ? 'kg' : 'packs' };
      }
      return next;
    });
  };

  const goStep2 = () => {
    const nextErr: Record<string, string> = {};
    if (!/^[1-9]\d{5}$/.test(pincode.trim())) {
      nextErr.pincode = t('Enter a valid 6-digit Indian pincode.', '6 अंकों का सही पिनकोड दर्ज करें।');
    }
    if (resolvedLocality.length < 2) {
      nextErr.locality = t('Choose or type your locality.', 'अपना मोहल्ला या क्षेत्र चुनें या लिखें।');
    }
    setErrors(nextErr);
    if (Object.keys(nextErr).length === 0) {
      recordFunnel('form_started');
      setStep(2);
    }
  };

  const goStep3 = () => {
    if (Object.keys(selectedProducts).length === 0) {
      setErrors({ products: t('Select at least one staple your household uses.', 'कम से कम एक अनाज या दाल चुनें।') });
      return;
    }
    setErrors({});
    setStep(3);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const search = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const payload = {
      pincode: pincode.trim(),
      city: city.trim() || undefined,
      state: stateName.trim() || undefined,
      locality: resolvedLocality,
      gpsLat: gps?.lat,
      gpsLng: gps?.lng,
      products: Object.entries(selectedProducts).map(([slug, val]) => ({
        slug: slug as PublicProductSlug,
        monthlyQuantity: val.qty ? Number(val.qty) : undefined,
        unit: val.unit,
      })),
      frequency,
      note: note.trim() || undefined,
      name: name.trim(),
      mobile: mobile.trim(),
      email: email.trim() || undefined,
      contactConsent,
      whatsappConsent,
      source: serviceability && !serviceability.serviceable ? 'WAITLIST' : (options.source ?? 'POPUP'),
      utmSource: search?.get('utm_source') || undefined,
      utmMedium: search?.get('utm_medium') || undefined,
      utmCampaign: search?.get('utm_campaign') || undefined,
      funnelEvents: [...funnelEvents, 'lead_saved'],
      website: honeypot,
    };

    const parsed = CreateLeadSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErr[key]) nextErr[key] = issue.message;
      }
      setErrors(nextErr);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch('/backend/public/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idempotencyKeyRef.current ? { 'Idempotency-Key': idempotencyKeyRef.current } : {}),
        },
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        if (res.status === 429) {
          setServerError(t('Too many requests from this connection. Wait a minute and try again.', 'इस कनेक्शन से बहुत अधिक अनुरोध हुए हैं। एक मिनट बाद प्रयास करें।'));
        } else {
          setServerError(body.message || t('Could not save your details right now. Please try WhatsApp below.', 'अभी विवरण सहेजा नहीं जा सका। कृपया नीचे व्हाट्सऐप से संपर्क करें।'));
        }
        return;
      }
      const data = (await res.json()) as CreateLeadResponse;
      setResult(data);
      setStep(4);
      try {
        window.localStorage.setItem(SUBMITTED_KEY, 'true');
        const prevCount = Number(window.localStorage.getItem(SUBMIT_COUNT_KEY) || '0');
        window.localStorage.setItem(SUBMIT_COUNT_KEY, String(prevCount + 1));
      } catch {
        // ignore
      }
    } catch {
      setServerError(t('Network unavailable. Check your connection or message us on WhatsApp.', 'नेटवर्क उपलब्ध नहीं है। कनेक्शन जांचें या व्हाट्सऐप पर लिखें।'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neel-950/60 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-popup-title"
        className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white text-ink-900 shadow-2xl sm:max-w-xl sm:rounded-2xl"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-ink-200 bg-neel-900 px-5 py-4 text-white">
          <div>
            <h2 id="lead-popup-title" className="font-display text-2xl leading-tight text-haldi-400">
              {step === 4
                ? t('Request noted', 'अनुरोध दर्ज हो गया')
                : t('Get Agahani delivered', 'अगहनी घर मँगवाएं')}
            </h2>
            {step < 4 && (
              <p className="mt-0.5 text-sm text-neel-100 tabular-nums">
                {t(`Step ${step} of 3`, `चरण ${step} / 3`)}
              </p>
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={t('Close dialog', 'डायलॉग बंद करें')}
            className="inline-flex size-11 items-center justify-center rounded-lg text-neel-100 hover:bg-neel-800 hover:text-white"
          >
            <IconClose className="size-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-neel-900">{t('Where are you?', 'आप कहाँ रहते हैं?')}</h3>
                <p className="text-sm text-ink-600">
                  {t(
                    'Check your pincode first so we give you an honest delivery schedule before asking for your number.',
                    'पहले अपना पिनकोड जांचें ताकि हम आपको डिलीवरी का सही दिन बता सकें।',
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="lead-pincode" className="block text-sm font-medium text-ink-900">
                  {t('6-digit pincode', '6 अंकों का पिनकोड')}
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="lead-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="831011"
                    aria-invalid={Boolean(errors.pincode)}
                    className="h-12 w-full rounded-lg border border-ink-300 bg-white px-3.5 text-base tabular-nums text-ink-900 placeholder:text-ink-500 focus:border-neel-800 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={requestGps}
                    className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-lg border border-ink-300 bg-paper-50 px-3.5 text-sm font-medium text-neel-900 hover:bg-neel-50"
                  >
                    <IconLocate className="size-4" />
                    <span className="hidden sm:inline">{t('Use my location', 'लोकेशन लें')}</span>
                  </button>
                </div>
                {errors.pincode && <p className="mt-1 text-sm text-sindoor-700">{errors.pincode}</p>}
                {gpsStatus && <p className="mt-1 text-xs text-ink-600">{gpsStatus}</p>}
              </div>

              {checkingPin && (
                <p className="text-sm text-ink-600">{t('Checking delivery schedule…', 'डिलीवरी क्षेत्र जांचा जा रहा है…')}</p>
              )}

              {serviceability && !checkingPin && (
                <div
                  role="status"
                  className={`rounded-lg border p-3.5 text-sm ${
                    serviceability.serviceable
                      ? 'border-dhaan-200 bg-dhaan-50 text-dhaan-700'
                      : 'border-haldi-200 bg-haldi-50 text-ink-900'
                  }`}
                >
                  <p className="font-medium">
                    {locale === 'hi' ? serviceability.messageHi : serviceability.messageEn}
                  </p>
                  {serviceability.serviceable && serviceability.minimumOrderInr !== null && (
                    <p className="mt-1 text-xs text-dhaan-700">
                      {t(
                        `Minimum order ₹${serviceability.minimumOrderInr} · Delivery fee ₹${serviceability.deliveryFeeInr ?? 0}`,
                        `न्यूनतम ऑर्डर ₹${serviceability.minimumOrderInr} · डिलीवरी शुल्क ₹${serviceability.deliveryFeeInr ?? 0}`,
                      )}
                    </p>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="lead-city" className="block text-sm font-medium text-ink-900">
                    {t('City', 'शहर')}
                  </label>
                  <input
                    id="lead-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Jamshedpur"
                    className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="lead-state" className="block text-sm font-medium text-ink-900">
                    {t('State', 'राज्य')}
                  </label>
                  <input
                    id="lead-state"
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="Jharkhand"
                    className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="lead-locality" className="block text-sm font-medium text-ink-900">
                  {t('Locality / Colony', 'मोहल्ला / कॉलोनी')}
                </label>
                {serviceability && serviceability.localities.length > 0 ? (
                  <div className="mt-1.5 space-y-2">
                    <select
                      id="lead-locality"
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      className="h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
                    >
                      {serviceability.localities.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                      <option value="__other__">{t('Another locality in this pincode…', 'इस पिनकोड का कोई अन्य मोहल्ला…')}</option>
                    </select>
                    {locality === '__other__' && (
                      <input
                        type="text"
                        value={customLocality}
                        onChange={(e) => setCustomLocality(e.target.value)}
                        placeholder={t('Type your street or colony', 'अपनी कॉलोनी या गली लिखें')}
                        className="h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
                      />
                    )}
                  </div>
                ) : (
                  <input
                    id="lead-locality"
                    type="text"
                    value={customLocality}
                    onChange={(e) => setCustomLocality(e.target.value)}
                    placeholder={t('e.g. Sonari, Kadma, Bistupur', 'जैसे सोनारी, कदमा, बिष्टुपुर')}
                    aria-invalid={Boolean(errors.locality)}
                    className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
                  />
                )}
                {errors.locality && <p className="mt-1 text-sm text-sindoor-700">{errors.locality}</p>}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={goStep2}
                  className="btn-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-haldi-500 px-5 text-base font-semibold text-neel-950 hover:bg-haldi-400"
                >
                  <span>
                    {serviceability && !serviceability.serviceable
                      ? t('Join waitlist and choose staples', 'प्रतीक्षा सूची में जुड़ें और अनाज चुनें')
                      : t('Choose what your kitchen needs', 'अपनी रसोई की ज़रूरत चुनें')}
                  </span>
                  <IconArrowRight className="size-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-neel-900">{t('What do you need?', 'आपको क्या-क्या चाहिए?')}</h3>
                <p className="text-sm text-ink-600">
                  {t(
                    'Pick the staples your household buys and roughly how much you go through in a month.',
                    'वे अनाज और दालें चुनें जो आपके घर में हर महीने लगते हैं।',
                  )}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {PRODUCT_CATALOG.map((p) => {
                  const active = Boolean(selectedProducts[p.slug]);
                  return (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => toggleProduct(p.slug)}
                      aria-pressed={active}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'border-neel-900 bg-neel-900 text-white'
                          : 'border-ink-300 bg-white text-ink-900 hover:border-neel-700'
                      }`}
                    >
                      {active && <IconCheck className="size-4 text-haldi-400" />}
                      <span>{locale === 'hi' ? p.nameHi : p.nameEn}</span>
                    </button>
                  );
                })}
              </div>
              {errors.products && <p className="text-sm text-sindoor-700">{errors.products}</p>}

              {Object.keys(selectedProducts).length > 0 && (
                <div className="space-y-2 rounded-lg border border-ink-200 bg-paper-50 p-3.5">
                  <p className="text-sm font-medium text-ink-900">
                    {t('Monthly estimate (optional)', 'मासिक अनुमान (वैकल्पिक)')}
                  </p>
                  {Object.entries(selectedProducts).map(([slug, val]) => {
                    const meta = PRODUCT_CATALOG.find((p) => p.slug === slug);
                    if (!meta) return null;
                    return (
                      <div key={slug} className="flex items-center justify-between gap-3">
                        <span className="text-sm text-ink-900">{locale === 'hi' ? meta.nameHi : meta.nameEn}</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0.5"
                            max="200"
                            step="0.5"
                            aria-label={`${meta.nameEn} quantity`}
                            value={val.qty}
                            onChange={(e) =>
                              setSelectedProducts((prev) => ({
                                ...prev,
                                [slug]: { ...prev[slug]!, qty: e.target.value },
                              }))
                            }
                            className="h-9 w-20 rounded border border-ink-300 bg-white px-2 text-right text-sm tabular-nums"
                          />
                          <select
                            aria-label={`${meta.nameEn} unit`}
                            value={val.unit}
                            onChange={(e) =>
                              setSelectedProducts((prev) => ({
                                ...prev,
                                [slug]: { ...prev[slug]!, unit: e.target.value as 'kg' | 'packs' },
                              }))
                            }
                            className="h-9 rounded border border-ink-300 bg-white px-2 text-sm"
                          >
                            <option value="kg">kg</option>
                            <option value="packs">{t('packs', 'पैक')}</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div>
                <p className="text-sm font-medium text-ink-900">{t('How often', 'कितनी बार')}</p>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {DELIVERY_FREQUENCIES.map((freq) => {
                    const label =
                      freq === 'WEEKLY'
                        ? t('Weekly', 'साप्ताहिक')
                        : freq === 'FORTNIGHTLY'
                          ? t('Fortnightly', 'पाक्षिक')
                          : t('Monthly', 'मासिक');
                    return (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => setFrequency(freq)}
                        aria-pressed={frequency === freq}
                        className={`h-11 rounded-lg border text-sm font-medium ${
                          frequency === freq
                            ? 'border-neel-900 bg-neel-50 text-neel-900'
                            : 'border-ink-300 bg-white text-ink-700 hover:border-neel-700'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="lead-note" className="block text-sm font-medium text-ink-900">
                  {t('Anything else for our team? (optional)', 'कोई विशेष नोट? (वैकल्पिक)')}
                </label>
                <textarea
                  id="lead-note"
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t('Preferred delivery day, pack sizes, or kitchen questions', 'पसंदीदा दिन या पैक आकार')}
                  className="mt-1.5 w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="h-12 rounded-lg border border-ink-300 px-5 text-sm font-medium text-ink-900 hover:bg-paper-100"
                >
                  {t('Back', 'पीछे')}
                </button>
                <button
                  type="button"
                  onClick={goStep3}
                  className="btn-press inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-haldi-500 px-5 text-base font-semibold text-neel-950 hover:bg-haldi-400"
                >
                  <span>{t('Next: contact details', 'आगे: संपर्क विवरण')}</span>
                  <IconArrowRight className="size-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-neel-900">{t('How do we reach you?', 'हम आपसे कैसे संपर्क करें?')}</h3>
                <p className="text-sm text-ink-600">
                  {t('We use WhatsApp to confirm your batch milling date and delivery slot.', 'हम बैच की पिसाई तारीख और डिलीवरी स्लॉट बताने के लिए व्हाट्सऐप करेंगे।')}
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
                  onChange={(e) => setName(e.target.value)}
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
                  onChange={(e) => setMobile(e.target.value)}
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
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
                />
                {errors.email && <p className="mt-1 text-sm text-sindoor-700">{errors.email}</p>}
              </div>

              {/* Separate, unticked DPDP consent boxes per Section 9 & 11 */}
              <div className="space-y-3 rounded-lg border border-ink-200 bg-paper-50 p-3.5 text-sm">
                <label className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={contactConsent}
                    onChange={(e) => setContactConsent(e.target.checked)}
                    className="mt-1 size-4 rounded border-ink-300 text-neel-900 focus:ring-haldi-500"
                  />
                  <span>
                    {t('Agahani may contact me about this request.', 'अगहनी इस अनुरोध के लिए मुझसे संपर्क कर सकती है।')}{' '}
                    <Link href="/privacy" onClick={onClose} className="font-medium text-neel-900 underline underline-offset-4">
                      {t('Privacy notice', 'गोपनीयता सूचना')}
                    </Link>
                  </span>
                </label>
                {errors.contactConsent && <p className="text-sm text-sindoor-700">{errors.contactConsent}</p>}

                <label className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={whatsappConsent}
                    onChange={(e) => setWhatsappConsent(e.target.checked)}
                    className="mt-1 size-4 rounded border-ink-300 text-neel-900 focus:ring-haldi-500"
                  />
                  <span className="text-ink-700">
                    {t('Send WhatsApp updates for new milling batches and offers (optional).', 'नए बैच और ऑफ़र की जानकारी व्हाट्सऐप पर भेजें (वैकल्पिक)।')}
                  </span>
                </label>
              </div>

              {needsTurnstile && (
                <p className="text-xs text-ink-600">
                  {t('Anti-spam verification is active for repeat submissions.', 'दोहराए गए अनुरोधों के लिए सुरक्षा जांच सक्रिय है।')}
                </p>
              )}

              {/* Honeypot */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="absolute -left-[9999px] h-0 w-0 opacity-0"
              />

              {serverError && (
                <p role="alert" className="rounded-lg border border-sindoor-600/30 bg-sindoor-50 p-3 text-sm text-sindoor-700">
                  {serverError}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="h-12 rounded-lg border border-ink-300 px-5 text-sm font-medium text-ink-900 hover:bg-paper-100"
                >
                  {t('Back', 'पीछे')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-press inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-haldi-500 px-5 text-base font-semibold text-neel-950 hover:bg-haldi-400 disabled:opacity-60"
                >
                  {submitting ? t('Saving…', 'सहेजा जा रहा है…') : t('Save and get WhatsApp update', 'सहेजें और व्हाट्सऐप अपडेट पाएं')}
                </button>
              </div>
            </form>
          )}

          {step === 4 && result && (
            <div className="space-y-4 py-2">
              <div className="inline-flex size-12 items-center justify-center rounded-full bg-dhaan-50 text-dhaan-700">
                <IconShieldCheck className="size-6" />
              </div>
              <p className="text-xl font-semibold text-neel-900">
                {locale === 'hi' ? result.messageHi : result.messageEn}
              </p>
              <p className="text-sm text-ink-600 tabular-nums">
                {t(`Reference ${result.leadCode}`, `संदर्भ संख्या ${result.leadCode}`)}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="btn-press inline-flex h-12 w-full items-center justify-center rounded-lg bg-neel-900 px-5 text-base font-medium text-white hover:bg-neel-800"
              >
                {t('Return to page', 'पेज पर वापस जाएं')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
