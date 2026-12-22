'use client';

import {
  DELIVERY_FREQUENCIES,
  type DeliveryFrequency,
  type PublicProductSlug,
} from '@agahani/shared';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import { useLocale } from '@/core/i18n/locale-provider';
import { IconArrowRight, IconCheck } from '@/shared/components/Icons';

interface BasketStepProps {
  selectedProducts: Record<string, { qty: string; unit: 'kg' | 'packs' }>;
  onToggleProduct: (slug: PublicProductSlug) => void;
  onUpdateQty: (slug: string, qty: string) => void;
  onUpdateUnit: (slug: string, unit: 'kg' | 'packs') => void;
  frequency: DeliveryFrequency;
  onFrequencyChange: (f: DeliveryFrequency) => void;
  note: string;
  onNoteChange: (n: string) => void;
  errors: Record<string, string>;
  onBack: () => void;
  onNext: () => void;
}

export function BasketStep({
  selectedProducts,
  onToggleProduct,
  onUpdateQty,
  onUpdateUnit,
  frequency,
  onFrequencyChange,
  note,
  onNoteChange,
  errors,
  onBack,
  onNext,
}: BasketStepProps) {
  const { locale, t } = useLocale();

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-neel-900">
          {t('What do you need?', 'आपको क्या-क्या चाहिए?')}
        </h3>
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
              onClick={() => onToggleProduct(p.slug)}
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
                <span className="text-sm text-ink-900">
                  {locale === 'hi' ? meta.nameHi : meta.nameEn}
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0.5"
                    max="200"
                    step="0.5"
                    aria-label={`${meta.nameEn} quantity`}
                    value={val.qty}
                    onChange={(e) => onUpdateQty(slug, e.target.value)}
                    className="h-9 w-20 rounded border border-ink-300 bg-white px-2 text-right text-sm tabular-nums"
                  />
                  <select
                    aria-label={`${meta.nameEn} unit`}
                    value={val.unit}
                    onChange={(e) => onUpdateUnit(slug, e.target.value as 'kg' | 'packs')}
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
                onClick={() => onFrequencyChange(freq)}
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
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder={t(
            'Preferred delivery day, pack sizes, or kitchen questions',
            'पसंदीदा दिन या पैक आकार',
          )}
          className="mt-1.5 w-full rounded-lg border border-ink-300 bg-white px-3 py-2 text-base text-ink-900 focus:border-neel-800 focus:outline-none"
        />
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="h-12 rounded-lg border border-ink-300 px-5 text-sm font-medium text-ink-900 hover:bg-paper-100"
        >
          {t('Back', 'पीछे')}
        </button>
        <button
          type="button"
          onClick={onNext}
          className="btn-press inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-haldi-500 px-5 text-base font-semibold text-neel-950 hover:bg-haldi-400"
        >
          <span>{t('Next: contact details', 'आगे: संपर्क विवरण')}</span>
          <IconArrowRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
