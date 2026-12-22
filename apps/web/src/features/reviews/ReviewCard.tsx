'use client';

import type { PublicReview } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import { IconShieldCheck, IconStar } from '@/shared/components/Icons';

export function ReviewCard({ rev }: { rev: PublicReview }) {
  const { locale, t } = useLocale();
  const productMeta = PRODUCT_CATALOG.find((p) => p.slug === rev.productSlug);
  const productLabel = productMeta
    ? locale === 'hi'
      ? productMeta.nameHi
      : productMeta.nameEn
    : rev.productName;

  return (
    <article className="flex w-[84vw] max-w-[340px] shrink-0 snap-start flex-col justify-between rounded-xl border border-ink-200 bg-paper-50 p-5 md:w-auto md:max-w-none">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-0.5 text-haldi-500"
            aria-label={`${rev.rating} out of 5 stars`}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <IconStar
                key={n}
                filled={n <= rev.rating}
                className={`size-4 ${n <= rev.rating ? 'text-haldi-500' : 'text-ink-300'}`}
              />
            ))}
          </div>
          <span className="text-xs text-ink-500 tabular-nums">{rev.monthLabel}</span>
        </div>

        <p className="mt-3 text-base leading-relaxed text-ink-900">
          {locale === 'hi' ? (rev.bodyHi ?? rev.body) : rev.body}
        </p>

        {rev.replyText && (
          <div className="mt-4 rounded-lg border border-neel-200 bg-neel-50 p-3.5 text-sm">
            <p className="font-semibold text-neel-900">{t('Agahani reply', 'अगहनी का जवाब')}</p>
            <p className="mt-1 text-ink-700">{rev.replyText}</p>
            {rev.replyBy && (
              <p className="mt-1 text-xs font-medium text-neel-800">— {rev.replyBy}</p>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 pt-3 text-xs">
        <div>
          <p className="font-semibold text-ink-900">
            {rev.customerName}, {rev.locality}
          </p>
          <a href="#products" className="text-neel-800 underline underline-offset-2">
            {productLabel}
          </a>
        </div>
        {rev.verified && (
          <span className="inline-flex items-center gap-1 rounded-full bg-dhaan-50 px-2.5 py-1 font-medium text-dhaan-700">
            <IconShieldCheck className="size-3.5" />
            <span>{t('Verified customer', 'सत्यापित ग्राहक')}</span>
          </span>
        )}
      </div>
    </article>
  );
}
