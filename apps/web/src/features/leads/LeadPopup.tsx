'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CreateLeadSchema,
  type CreateLeadResponse,
  type DeliveryFrequency,
  type PublicProductSlug,
  type ServiceabilityResult,
} from '@agahani/shared';
import { checkPincodeServiceability, inferCityStateFromPincode } from '@/core/api/public-api';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import { useLocale } from '@/core/i18n/locale-provider';
import type { PopupRequestOptions } from '@/core/api/site-provider';
import { IconShieldCheck } from '@/shared/components/Icons';
import { Modal } from '@/shared/components/Modal';
import { PincodeStep } from './PincodeStep';
import { BasketStep } from './BasketStep';
import { ContactStep } from './ContactStep';

interface LeadPopupProps {
  open: boolean;
  options: PopupRequestOptions;
  onClose: () => void;
}

const SUBMITTED_KEY = 'agahani_lead_submitted';

export function LeadPopup({ open, options, onClose }: LeadPopupProps) {
  const { locale, t } = useLocale();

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

  const [selectedProducts, setSelectedProducts] = useState<
    Record<string, { qty: string; unit: 'kg' | 'packs' }>
  >({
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
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CreateLeadResponse | null>(null);
  const [funnelEvents, setFunnelEvents] = useState<string[]>([]);
  const idempotencyKeyRef = useRef<string>('');

  const recordFunnel = (event: string) => {
    setFunnelEvents((prev) => (prev.includes(event) ? prev : [...prev, event]));
  };

  useEffect(() => {
    if (!open) return;
    idempotencyKeyRef.current =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `lead-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    setErrors({});
    setServerError(null);
    setResult(null);
    setTurnstileToken(null);
    setStep(options.initialStep ?? 1);
    recordFunnel('popup_shown');

    if (options.prefillPincode) setPincode(options.prefillPincode);
    if (options.prefillProduct) {
      setSelectedProducts((prev) => ({
        ...prev,
        [options.prefillProduct!]: prev[options.prefillProduct!] ?? { qty: '2', unit: 'packs' },
      }));
    }
  }, [open, options]);

  useEffect(() => {
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setServiceability(null);
      return;
    }

    const ctrl = new AbortController();
    setCheckingPin(true);
    const inferred = inferCityStateFromPincode(clean);

    checkPincodeServiceability(clean, ctrl.signal)
      .then((data) => {
        setServiceability(data);
        setCity(data.city || inferred.city);
        setStateName(data.state || inferred.state);
        if (data.localities.length > 0) setLocality(data.localities[0]!);
        recordFunnel(`pincode_checked:${clean}:${data.status}`);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!ctrl.signal.aborted) setCheckingPin(false);
      });

    return () => ctrl.abort();
  }, [pincode]);

  const resolvedLocality =
    locality === '__other__' ? customLocality.trim() : locality.trim() || customLocality.trim();

  const requestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus(t('Location is unavailable in this browser.', 'इस ब्राउज़र में लोकेशन उपलब्ध नहीं है।'));
      return;
    }
    setGpsStatus(t('Reading your location…', 'लोकेशन प्राप्त की जा रही है…'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setGpsStatus(t('GPS point attached.', 'जीपीएस लोकेशन जुड़ गई है।'));
      },
      () => {
        setGpsStatus(
          t(
            'Could not read GPS — enter your locality below.',
            'जीपीएस नहीं मिल सका — नीचे अपना मोहल्ला लिखें।',
          ),
        );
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
        next[slug] = {
          qty: meta && meta.packSizeKg >= 1 ? String(meta.packSizeKg) : '1',
          unit: meta && meta.packSizeKg >= 1 ? 'kg' : 'packs',
        };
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
      setErrors({
        products: t(
          'Select at least one staple your household uses.',
          'कम से कम एक अनाज या दाल चुनें।',
        ),
      });
      return;
    }
    setErrors({});
    setStep(3);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const search =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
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
      source:
        serviceability && !serviceability.serviceable ? 'WAITLIST' : (options.source ?? 'POPUP'),
      utmSource: search?.get('utm_source') || undefined,
      utmMedium: search?.get('utm_medium') || undefined,
      utmCampaign: search?.get('utm_campaign') || undefined,
      funnelEvents: [...funnelEvents, 'lead_saved'],
      ...(turnstileToken ? { turnstileToken } : {}),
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
        setServerError(
          res.status === 429
            ? t(
                'Too many requests from this connection. Wait a minute and try again.',
                'इस कनेक्शन से बहुत अधिक अनुरोध हुए हैं। एक मिनट बाद प्रयास करें।',
              )
            : body.message ||
                t(
                  'Could not save your details right now. Please try WhatsApp below.',
                  'अभी विवरण सहेजा नहीं जा सका। कृपया नीचे व्हाट्सऐप से संपर्क करें।',
                ),
        );
        return;
      }
      const data = (await res.json()) as CreateLeadResponse;
      setResult(data);
      setStep(4);
      try {
        window.localStorage.setItem(SUBMITTED_KEY, 'true');
      } catch {
        // ignore
      }
    } catch {
      setServerError(
        t(
          'Network unavailable. Check your connection or message us on WhatsApp.',
          'नेटवर्क उपलब्ध नहीं है। कनेक्शन जांचें या व्हाट्सऐप पर लिखें।',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        step === 4
          ? t('Request noted', 'अनुरोध दर्ज हो गया')
          : t('Get Agahani delivered', 'अगहनी घर मँगवाएं')
      }
      subtitle={step < 4 ? t(`Step ${step} of 3`, `चरण ${step} / 3`) : undefined}
      closeLabel={t('Close dialog', 'डायलॉग बंद करें')}
      maxWidthClass="sm:max-w-xl"
      bodyClassName="overflow-y-auto px-5 py-5 sm:px-6"
    >
      {step === 1 && (
        <PincodeStep
          pincode={pincode}
          onPincodeChange={setPincode}
          checkingPin={checkingPin}
          serviceability={serviceability}
          city={city}
          onCityChange={setCity}
          stateName={stateName}
          onStateChange={setStateName}
          locality={locality}
          onLocalityChange={setLocality}
          customLocality={customLocality}
          onCustomLocalityChange={setCustomLocality}
          gpsStatus={gpsStatus}
          onRequestGps={requestGps}
          errors={errors}
          onNext={goStep2}
        />
      )}

      {step === 2 && (
        <BasketStep
          selectedProducts={selectedProducts}
          onToggleProduct={toggleProduct}
          onUpdateQty={(slug, qty) =>
            setSelectedProducts((prev) => ({ ...prev, [slug]: { ...prev[slug]!, qty } }))
          }
          onUpdateUnit={(slug, unit) =>
            setSelectedProducts((prev) => ({ ...prev, [slug]: { ...prev[slug]!, unit } }))
          }
          frequency={frequency}
          onFrequencyChange={setFrequency}
          note={note}
          onNoteChange={setNote}
          errors={errors}
          onBack={() => setStep(1)}
          onNext={goStep3}
        />
      )}

      {step === 3 && (
        <ContactStep
          name={name}
          onNameChange={setName}
          mobile={mobile}
          onMobileChange={setMobile}
          email={email}
          onEmailChange={setEmail}
          contactConsent={contactConsent}
          onContactConsentChange={setContactConsent}
          whatsappConsent={whatsappConsent}
          onWhatsappConsentChange={setWhatsappConsent}
          honeypot={honeypot}
          onHoneypotChange={setHoneypot}
          onTurnstileToken={setTurnstileToken}
          errors={errors}
          serverError={serverError}
          submitting={submitting}
          onClose={onClose}
          onBack={() => setStep(2)}
          onSubmit={handleSubmit}
        />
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
    </Modal>
  );
}
