'use client';

import type { ServiceabilityResult } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { IconArrowRight, IconLocate } from '@/shared/components/Icons';

interface PincodeStepProps {
  pincode: string;
  onPincodeChange: (pin: string) => void;
  checkingPin: boolean;
  serviceability: ServiceabilityResult | null;
  city: string;
  onCityChange: (v: string) => void;
  stateName: string;
  onStateChange: (v: string) => void;
  locality: string;
  onLocalityChange: (v: string) => void;
  customLocality: string;
  onCustomLocalityChange: (v: string) => void;
  gpsStatus: string;
  onRequestGps: () => void;
  errors: Record<string, string>;
  onNext: () => void;
}

export function PincodeStep({
  pincode,
  onPincodeChange,
  checkingPin,
  serviceability,
  city,
  onCityChange,
  stateName,
  onStateChange,
  locality,
  onLocalityChange,
  customLocality,
  onCustomLocalityChange,
  gpsStatus,
  onRequestGps,
  errors,
  onNext,
}: PincodeStepProps) {
  const { locale, t } = useLocale();

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-neel-900">
          {t('Where are you?', 'आप कहाँ रहते हैं?')}
        </h3>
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
            onChange={(e) => onPincodeChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="831011"
            aria-invalid={Boolean(errors.pincode)}
            className="h-12 w-full rounded-lg border border-ink-300 bg-white px-3.5 text-base tabular-nums text-ink-900 placeholder:text-ink-500 focus:border-neel-800 focus:outline-none"
          />
          <button
            type="button"
            onClick={onRequestGps}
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
        <p className="text-sm text-ink-600">
          {t('Checking delivery schedule…', 'डिलीवरी क्षेत्र जांचा जा रहा है…')}
        </p>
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
            onChange={(e) => onCityChange(e.target.value)}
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
            onChange={(e) => onStateChange(e.target.value)}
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
              onChange={(e) => onLocalityChange(e.target.value)}
              className="h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
            >
              {serviceability.localities.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
              <option value="__other__">
                {t('Another locality in this pincode…', 'इस पिनकोड का कोई अन्य मोहल्ला…')}
              </option>
            </select>
            {locality === '__other__' && (
              <input
                type="text"
                value={customLocality}
                onChange={(e) => onCustomLocalityChange(e.target.value)}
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
            onChange={(e) => onCustomLocalityChange(e.target.value)}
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
          onClick={onNext}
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
  );
}
