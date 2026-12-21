'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CreateEnquirySchema, INDIAN_STATES, type CreateEnquiryInput } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { zodFormResolver } from '@/core/utils/forms';

const inputClass =
  'mt-1.5 block h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-base text-ink-900 placeholder:text-ink-500 focus:border-neel-800 focus:outline-none aria-[invalid=true]:border-sindoor-600';

export function PartnerForm() {
  const { t } = useLocale();
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState, reset } = useForm<CreateEnquiryInput>({
    resolver: zodFormResolver<CreateEnquiryInput>(CreateEnquirySchema),
    defaultValues: { kind: 'FPO' },
  });
  const err = (name: string) =>
    (formState.errors as Record<string, { message?: string } | undefined>)[name]?.message;

  const kinds = [
    { value: 'FPO', label: t('An FPO or farmer group', 'एक एफपीओ या किसान समूह') },
    { value: 'FARMER', label: t('A farmer', 'एक किसान') },
    {
      value: 'RETAIL_PARTNER',
      label: t('A shop that wants to stock Agahani', 'अगहनी रखने की इच्छुक दुकान'),
    },
    { value: 'CUSTOMER', label: t('A customer', 'एक ग्राहक') },
    { value: 'OTHER', label: t('Something else', 'अन्य') },
  ];

  const onSubmit = async (values: CreateEnquiryInput) => {
    setServerError(null);
    const res = await fetch('/backend/public/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    }).catch(() => null);
    if (!res || !res.ok) {
      const body = res ? ((await res.json().catch(() => ({}))) as { message?: string }) : {};
      setServerError(
        res?.status === 429
          ? t(
              'Too many messages from this connection. Try again in a minute.',
              'बहुत अधिक संदेश भेजे गए हैं। एक मिनट बाद प्रयास करें।',
            )
          : (body.message ??
              t(
                'Your message could not be sent. Check your connection and try again.',
                'संदेश भेजा नहीं जा सका। कृपया दोबारा प्रयास करें।',
              )),
      );
      return;
    }
    setDone(true);
    reset({ kind: 'FPO' });
  };

  if (done) {
    return (
      <div
        role="status"
        className="rounded-xl border border-dhaan-200 bg-dhaan-50 p-6 text-dhaan-700"
      >
        <p className="text-lg font-semibold">
          {t('Thank you. We’ve received your message.', 'धन्यवाद। आपका संदेश मिल गया है।')}
        </p>
        <p className="mt-1 text-sm">
          {t(
            'Someone from our sourcing team will call you on the number you gave, usually within two working days.',
            'हमारी खरीद टीम दो कार्य दिवसों के भीतर आपके दिए गए नंबर पर संपर्क करेगी।',
          )}
        </p>
        <button
          type="button"
          className="mt-4 text-sm font-semibold underline underline-offset-4"
          onClick={() => setDone(false)}
        >
          {t('Send another message', 'एक और संदेश भेजें')}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
      <label className="sm:col-span-2">
        <span className="text-sm font-medium text-ink-900">
          {t('I am writing as', 'मैं लिख रहा/रही हूँ')}
        </span>
        <select {...register('kind')} className={inputClass}>
          {kinds.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="text-sm font-medium text-ink-900">{t('Your name', 'आपका नाम')}</span>
        <input
          {...register('name')}
          autoComplete="name"
          aria-invalid={!!err('name')}
          className={inputClass}
        />
        {err('name') && (
          <span role="alert" className="mt-1 block text-sm text-sindoor-700">
            {err('name')}
          </span>
        )}
      </label>
      <label>
        <span className="text-sm font-medium text-ink-900">
          {t('FPO or organisation', 'एफपीओ या संस्था')}{' '}
          <span className="font-normal text-ink-500">({t('optional', 'वैकल्पिक')})</span>
        </span>
        <input {...register('organisation')} autoComplete="organization" className={inputClass} />
      </label>
      <label>
        <span className="text-sm font-medium text-ink-900">{t('Mobile number', 'मोबाइल नंबर')}</span>
        <input
          {...register('phone')}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="98765 43210"
          aria-invalid={!!err('phone')}
          className={inputClass}
        />
        {err('phone') && (
          <span role="alert" className="mt-1 block text-sm text-sindoor-700">
            {err('phone')}
          </span>
        )}
      </label>
      <label>
        <span className="text-sm font-medium text-ink-900">
          {t('Email', 'ईमेल')}{' '}
          <span className="font-normal text-ink-500">({t('optional', 'वैकल्पिक')})</span>
        </span>
        <input
          {...register('email')}
          type="email"
          autoComplete="email"
          aria-invalid={!!err('email')}
          className={inputClass}
        />
        {err('email') && (
          <span role="alert" className="mt-1 block text-sm text-sindoor-700">
            {err('email')}
          </span>
        )}
      </label>
      <label>
        <span className="text-sm font-medium text-ink-900">{t('State', 'राज्य')}</span>
        <select {...register('stateCode')} className={inputClass}>
          <option value="">{t('Choose…', 'चुनें…')}</option>
          {[...INDIAN_STATES]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        <span className="text-sm font-medium text-ink-900">
          {t('District', 'जिला')}{' '}
          <span className="font-normal text-ink-500">({t('optional', 'वैकल्पिक')})</span>
        </span>
        <input {...register('district')} className={inputClass} />
      </label>
      <label className="sm:col-span-2">
        <span className="text-sm font-medium text-ink-900">{t('Message', 'संदेश')}</span>
        <textarea
          {...register('message')}
          rows={3}
          placeholder={t(
            'What you grow or sell, roughly how much, and when it is harvested',
            'आप क्या उगाते या बेचते हैं, मात्रा और कटाई का समय',
          )}
          aria-invalid={!!err('message')}
          className={`${inputClass} h-auto py-2.5`}
        />
        {err('message') && (
          <span role="alert" className="mt-1 block text-sm text-sindoor-700">
            {err('message')}
          </span>
        )}
      </label>
      <input
        {...register('website')}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />
      {serverError && (
        <p role="alert" className="text-sm text-sindoor-700 sm:col-span-2">
          {serverError}
        </p>
      )}
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={formState.isSubmitting}
          className="btn-press inline-flex h-12 items-center rounded-lg bg-neel-900 px-6 text-base font-semibold text-white hover:bg-neel-800 disabled:opacity-60"
        >
          {formState.isSubmitting ? t('Sending…', 'भेजा जा रहा है…') : t('Send message', 'संदेश भेजें')}
        </button>
        <p className="mt-2.5 text-xs text-ink-500">
          {t(
            'We use these details only to reply to you.',
            'हम इस जानकारी का उपयोग केवल आपसे संपर्क करने के लिए करते हैं।',
          )}
        </p>
      </div>
    </form>
  );
}
