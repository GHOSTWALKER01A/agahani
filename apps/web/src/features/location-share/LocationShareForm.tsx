'use client';

import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { SubmitPublicLocationSchema } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { zodFormResolver } from '@/core/utils/forms';

interface TokenInfo {
  farmerFirstName: string;
  village: string;
  block: string;
  district: string;
  type: string;
  expiresAt: string;
}

interface LocationFormValues {
  latitude: string | number;
  longitude: string | number;
  accuracyMeters: number;
  source: 'FARMER_LINK' | 'SATELLITE_PIN';
  consentConfirmed: boolean;
}

export function LocationShareForm({ token }: { token: string }) {
  const { t } = useLocale();
  const [info, setInfo] = useState<TokenInfo | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [done, setDone] = useState(false);

  const form = useForm<LocationFormValues>({
    resolver: zodFormResolver<LocationFormValues>(SubmitPublicLocationSchema),
    defaultValues: {
      latitude: '',
      longitude: '',
      accuracyMeters: 18,
      source: 'FARMER_LINK',
      consentConfirmed: false,
    },
  });

  const latVal = useWatch({ control: form.control, name: 'latitude' });
  const lngVal = useWatch({ control: form.control, name: 'longitude' });
  const accVal = useWatch({ control: form.control, name: 'accuracyMeters' });
  const consentVal = useWatch({ control: form.control, name: 'consentConfirmed' });

  useEffect(() => {
    fetch(`/backend/public/location/${encodeURIComponent(token)}`)
      .then(async (r) => {
        if (!r.ok) {
          const b = (await r.json().catch(() => ({}))) as { message?: string };
          throw new Error(
            b.message ||
              t('This link is invalid or has expired.', 'यह लिंक अमान्य या समाप्त हो चुका है।'),
          );
        }
        return r.json() as Promise<TokenInfo>;
      })
      .then(setInfo)
      .catch((e: unknown) =>
        setLoadErr(
          e instanceof Error ? e.message : t('Unable to load link.', 'लिंक लोड नहीं हो सका।'),
        ),
      );
  }, [token, t]);

  function capturePhoneGps() {
    setSubmitErr(null);
    if (!navigator.geolocation) {
      setSubmitErr(
        t(
          'GPS is unavailable on this device. Please enter coordinates below.',
          'आपके फ़ोन में GPS उपलब्ध नहीं है। कृपया नीचे निर्देशांक दर्ज करें।',
        ),
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        form.setValue('latitude', pos.coords.latitude.toFixed(6), { shouldValidate: true });
        form.setValue('longitude', pos.coords.longitude.toFixed(6), { shouldValidate: true });
        form.setValue('accuracyMeters', Math.round(pos.coords.accuracy), { shouldValidate: true });
        form.setValue('source', 'FARMER_LINK');
      },
      () => {
        setLocating(false);
        setSubmitErr(
          t(
            'Could not read GPS location. Enable location access or enter coordinates manually.',
            'GPS लोकेशन नहीं मिल सकी। फ़ोन की लोकेशन चालू करें या नीचे निर्देशांक दर्ज करें।',
          ),
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const onSubmit = async (values: LocationFormValues) => {
    setSubmitErr(null);
    try {
      const res = await fetch(`/backend/public/location/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const b = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(b.message || t('Could not save location.', 'स्थान सहेजा नहीं जा सका।'));
      }
      setDone(true);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : t('Something went wrong.', 'त्रुटि हुई'));
    }
  };

  const errMsg = (name: string) =>
    (form.formState.errors as Record<string, { message?: string } | undefined>)[name]?.message;

  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <div className="rounded-2xl border border-ink-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-dhaan-700">
          {t('AGAHANI · CONSENT-BASED LOCATION', 'AGAHANI · सहमति-आधारित स्थान')}
        </p>
        <h1 className="mt-1 font-display text-2xl text-neel-900">
          {t('Share your farm or pickup point', 'Agahani को अपने खेत की जगह बताएं')}
        </h1>
        <p className="mt-1 text-sm text-ink-600">
          {t(
            'Shared only once with your permission. Agahani never tracks your phone automatically.',
            'आपकी अनुमति से केवल एक बार साझा किया जाता है। आपका फ़ोन कभी स्वतः ट्रैक नहीं किया जाता।',
          )}
        </p>

        {(loadErr || submitErr) && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-sindoor-600/30 bg-sindoor-50 p-3 text-sm text-sindoor-700"
          >
            {loadErr || submitErr}
          </div>
        )}

        {done ? (
          <div
            role="status"
            className="mt-6 rounded-xl border border-dhaan-200 bg-dhaan-50 p-5 text-center"
          >
            <svg
              className="mx-auto size-10 text-dhaan-700"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <p className="mt-2 text-lg font-semibold text-neel-950">
              {t(
                'Thank you! Your farm location has been saved.',
                'धन्यवाद! आपका स्थान सुरक्षित सहेज लिया गया है।',
              )}
            </p>
            <p className="mt-1 text-sm text-dhaan-700">
              {t(
                'Agahani can now send accurate prices from your two nearest mandis. You can ask to delete this anytime.',
                'Agahani अब आपको आपके नज़दीकी 2 मंडियों के सही भाव भेज पाएगी। आप कभी भी इसे हटवा सकते हैं।',
              )}
            </p>
          </div>
        ) : info ? (
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
            <div className="rounded-lg border border-ink-100 bg-paper-50 p-3 text-sm text-ink-700">
              {t('Namaste', 'नमस्ते')} <strong>{info.farmerFirstName}</strong> · {info.village},{' '}
              {info.block}, {info.district}
            </div>

            <button
              type="button"
              onClick={capturePhoneGps}
              disabled={locating}
              className="btn-press flex w-full items-center justify-center gap-2 rounded-lg bg-neel-900 px-4 py-3 text-sm font-medium text-white hover:bg-neel-800 disabled:opacity-60"
            >
              <svg
                className="size-4 text-haldi-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="7" />
                <circle cx="12" cy="12" r="2" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
              <span>
                {locating
                  ? t('Reading GPS…', 'GPS खोजा जा रहा है…')
                  : t(
                      'Standing at the farm? Capture current GPS',
                      'खेत पर खड़े हैं? अभी अपना GPS स्थान लें',
                    )}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-ink-700">
                  {t('Latitude', 'अक्षांश (Latitude)')}
                </span>
                <input
                  {...form.register('latitude', {
                    onChange: () => form.setValue('source', 'SATELLITE_PIN'),
                  })}
                  type="number"
                  step="0.000001"
                  placeholder="24.162000"
                  aria-invalid={!!errMsg('latitude')}
                  className="mt-1 w-full rounded-lg border border-ink-300 px-3 py-2 text-ink-900 tabular-nums focus:border-neel-800 focus:outline-none"
                />
                {errMsg('latitude') && (
                  <span className="mt-1 block text-xs text-sindoor-700">{errMsg('latitude')}</span>
                )}
              </label>
              <label className="block">
                <span className="text-xs font-medium text-ink-700">
                  {t('Longitude', 'देशांतर (Longitude)')}
                </span>
                <input
                  {...form.register('longitude', {
                    onChange: () => form.setValue('source', 'SATELLITE_PIN'),
                  })}
                  type="number"
                  step="0.000001"
                  placeholder="83.809000"
                  aria-invalid={!!errMsg('longitude')}
                  className="mt-1 w-full rounded-lg border border-ink-300 px-3 py-2 text-ink-900 tabular-nums focus:border-neel-800 focus:outline-none"
                />
                {errMsg('longitude') && (
                  <span className="mt-1 block text-xs text-sindoor-700">{errMsg('longitude')}</span>
                )}
              </label>
            </div>

            {Boolean(latVal && lngVal) && (
              <p className="text-xs font-medium text-dhaan-700 tabular-nums">
                {t(`Estimated accuracy: ±${accVal ?? 25} m`, `सटीकता: ±${accVal ?? 25} मीटर`)}
              </p>
            )}

            <label className="flex items-start gap-2.5 rounded-lg border border-ink-200 bg-paper-50 p-3 text-xs text-ink-700">
              <input
                type="checkbox"
                {...form.register('consentConfirmed')}
                className="mt-0.5 size-4 accent-neel-900"
              />
              <span>
                {t(
                  'I agree that Agahani may store this farm coordinate only for mandi price updates and harvest collection.',
                  'मैं सहमत हूँ कि Agahani केवल मंडी भाव अपडेट और उपज संग्रहण के लिए यह स्थान सहेजे।',
                )}
              </span>
            </label>
            {errMsg('consentConfirmed') && (
              <p className="text-xs text-sindoor-700">{errMsg('consentConfirmed')}</p>
            )}

            <button
              type="submit"
              disabled={!consentVal || form.formState.isSubmitting}
              className="btn-press flex w-full items-center justify-center gap-2 rounded-lg bg-haldi-500 px-4 py-3 text-sm font-semibold text-neel-950 hover:bg-haldi-400 disabled:opacity-50"
            >
              {form.formState.isSubmitting
                ? t('Saving…', 'सहेजा जा रहा है…')
                : t('Save location securely', 'स्थान सुरक्षित सहेजें')}
            </button>
          </form>
        ) : !loadErr ? (
          <p className="mt-4 text-sm text-ink-500">{t('Checking link…', 'लिंक की जांच हो रही है…')}</p>
        ) : null}
      </div>
    </main>
  );
}
