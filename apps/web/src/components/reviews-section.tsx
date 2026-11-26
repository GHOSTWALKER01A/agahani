'use client';

import { useMemo, useState } from 'react';
import type { PublicProductSlug, PublicReview, PublicReviewSummary } from '@agahani/shared';
import { PRODUCT_CATALOG, SITE } from '@/lib/content';
import { useLocale } from '@/lib/i18n';
import { IconArrowRight, IconClose, IconShieldCheck, IconStar } from '@/components/icons';

interface ReviewsSectionProps {
  summary: PublicReviewSummary;
  reviews: PublicReview[];
}

export function ReviewsSection({ summary, reviews }: ReviewsSectionProps) {
  const { locale, t } = useLocale();
  const [selectedSlug, setSelectedSlug] = useState<'all' | PublicProductSlug>('all');
  const [allOpen, setAllOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'highest' | 'lowest'>('newest');

  const filtered = useMemo(() => {
    const base = selectedSlug === 'all' ? reviews : reviews.filter((r) => r.productSlug === selectedSlug);
    return [...base].sort((a, b) => {
      if (sortBy === 'highest') return b.rating - a.rating || b.createdAt.localeCompare(a.createdAt);
      if (sortBy === 'lowest') return a.rating - b.rating || b.createdAt.localeCompare(a.createdAt);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [reviews, selectedSlug, sortBy]);

  const visibleCards = filtered.slice(0, 3);

  return (
    <section id="reviews" className="border-t border-ink-200 bg-white py-14 lg:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
              {t('What Jamshedpur households say', 'जमशेदपुर के परिवार क्या कहते हैं')}
            </h2>
            <p className="mt-2 max-w-[62ch] text-base text-ink-600">
              {t(
                'Collected after delivery or at our Kadma store counter. Verified reviews match a real order or bill; critical reviews carry our team’s reply.',
                'डिलीवरी के 5 दिन बाद या कदमा स्टोर से प्राप्त प्रतिक्रियाएं। 3 स्टार या उससे कम की समीक्षाओं पर हमारी टीम का जवाब भी दर्ज है।',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {SITE.googleReviewsUrl && (
              <a
                href={SITE.googleReviewsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-ink-300 px-3.5 text-sm font-medium text-neel-900 hover:bg-paper-50"
              >
                <span>{t('Read our Google reviews', 'Google समीक्षाएं पढ़ें')}</span>
                <IconArrowRight className="size-4" />
              </a>
            )}
            <button
              type="button"
              onClick={() => setAllOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-neel-900 px-4 text-sm font-semibold text-neel-900 hover:bg-neel-50"
            >
              <span>{t('Read all reviews', 'सभी समीक्षाएं देखें')}</span>
            </button>
          </div>
        </div>

        {/* Summary bar: only shown once >= 20 reviews exist per Section 3 */}
        {summary.showSummaryBar && (
          <div className="mt-6 grid gap-6 rounded-xl border border-ink-200 bg-paper-50 p-5 sm:grid-cols-[200px_1fr] sm:items-center">
            <div>
              <p className="font-display text-4xl text-neel-900 tabular-nums">{summary.averageRating.toFixed(1)} / 5</p>
              <p className="text-sm text-ink-600 tabular-nums">
                {t(`${summary.totalCount} verified & store reviews`, `${summary.totalCount} समीक्षाएं`)}
              </p>
            </div>
            <div className="space-y-1.5">
              {summary.distribution.map((row) => {
                const pct = summary.totalCount > 0 ? Math.round((row.count / summary.totalCount) * 100) : 0;
                return (
                  <div key={row.stars} className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="w-10 text-ink-700">{row.stars} ★</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-200">
                      <div className="h-full bg-haldi-500" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-8 text-right text-ink-600">{row.count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Filter chips */}
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label={t('Filter reviews by product', 'उत्पाद के अनुसार फ़िल्टर करें')}>
          <button
            type="button"
            onClick={() => setSelectedSlug('all')}
            aria-pressed={selectedSlug === 'all'}
            className={`h-9 rounded-full border px-3.5 text-sm font-medium transition-colors ${
              selectedSlug === 'all'
                ? 'border-neel-900 bg-neel-900 text-white'
                : 'border-ink-300 bg-white text-ink-700 hover:border-neel-700'
            }`}
          >
            {t('All products', 'सभी अनाज')}
          </button>
          {PRODUCT_CATALOG.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => setSelectedSlug(p.slug)}
              aria-pressed={selectedSlug === p.slug}
              className={`h-9 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                selectedSlug === p.slug
                  ? 'border-neel-900 bg-neel-900 text-white'
                  : 'border-ink-300 bg-white text-ink-700 hover:border-neel-700'
              }`}
            >
              {locale === 'hi' ? p.nameHi : p.nameEn}
            </button>
          ))}
        </div>

        {/* Cards: 3-col desktop, horizontal swipe mobile */}
        {visibleCards.length > 0 ? (
          <div className="no-scrollbar mt-7 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
            {visibleCards.map((rev) => (
              <ReviewCard key={rev.id} rev={rev} />
            ))}
          </div>
        ) : (
          <div className="mt-7 rounded-xl border border-ink-200 bg-paper-50 p-6 text-sm text-ink-600">
            {t('No reviews for this staple yet — select “All products” to read household feedback.', 'इस अनाज के लिए अभी कोई समीक्षा नहीं है।')}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-4 text-xs text-ink-500">
          <p>{t('We publish every review except abuse, spam or personal details.', 'गाली-गलौज, स्पैम या निजी जानकारी को छोड़कर हर समीक्षा प्रकाशित की जाती है।')}</p>
          <p>{t('Any thank-you offer for leaving a review goes to every reviewer whatever their rating.', 'समीक्षा लिखने के लिए कोई भी आभार उपहार रेटिंग की परवाह किए बिना हर ग्राहक को मिलता है।')}</p>
        </div>
      </div>

      {/* Full reviews modal */}
      {allOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neel-950/65 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAllOpen(false);
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="all-reviews-title" className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-200 bg-neel-900 px-5 py-4 text-white">
              <h3 id="all-reviews-title" className="font-display text-2xl text-haldi-400">
                {t('All customer reviews', 'सभी ग्राहक समीक्षाएं')}
              </h3>
              <button
                type="button"
                onClick={() => setAllOpen(false)}
                aria-label={t('Close reviews list', 'समीक्षा सूची बंद करें')}
                className="inline-flex size-10 items-center justify-center rounded-lg text-neel-100 hover:bg-neel-800"
              >
                <IconClose className="size-5" />
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 bg-paper-50 px-5 py-3 text-sm">
              <span className="text-ink-600 tabular-nums">{t(`${filtered.length} reviews`, `${filtered.length} समीक्षाएं`)}</span>
              <div className="flex items-center gap-2">
                <label htmlFor="review-sort" className="text-ink-700">{t('Sort by', 'क्रम')}:</label>
                <select
                  id="review-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'highest' | 'lowest')}
                  className="h-9 rounded-md border border-ink-300 bg-white px-2.5 text-sm"
                >
                  <option value="newest">{t('Newest', 'नवीनतम')}</option>
                  <option value="highest">{t('Highest rated', 'उच्चतम रेटिंग')}</option>
                  <option value="lowest">{t('Lowest rated', 'न्यूनतम रेटिंग')}</option>
                </select>
              </div>
            </div>
            <div className="grid gap-4 overflow-y-auto p-5">
              {filtered.map((rev) => (
                <ReviewCard key={rev.id} rev={rev} />
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ReviewCard({ rev }: { rev: PublicReview }) {
  const { locale, t } = useLocale();
  const productMeta = PRODUCT_CATALOG.find((p) => p.slug === rev.productSlug);
  const productLabel = productMeta ? (locale === 'hi' ? productMeta.nameHi : productMeta.nameEn) : rev.productName;

  return (
    <article className="flex w-[84vw] max-w-[340px] shrink-0 snap-start flex-col justify-between rounded-xl border border-ink-200 bg-paper-50 p-5 md:w-auto md:max-w-none">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 text-haldi-500" aria-label={`${rev.rating} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <IconStar key={n} filled={n <= rev.rating} className={`size-4 ${n <= rev.rating ? 'text-haldi-500' : 'text-ink-300'}`} />
            ))}
          </div>
          <span className="text-xs text-ink-500 tabular-nums">{rev.monthLabel}</span>
        </div>

        <p className="mt-3 text-base leading-relaxed text-ink-900">
          {locale === 'hi' ? rev.bodyHi ?? rev.body : rev.body}
        </p>

        {rev.replyText && (
          <div className="mt-4 rounded-lg border border-neel-200 bg-neel-50 p-3.5 text-sm">
            <p className="font-semibold text-neel-900">{t('Agahani reply', 'अगहनी का जवाब')}</p>
            <p className="mt-1 text-ink-700">{rev.replyText}</p>
            {rev.replyBy && <p className="mt-1 text-xs font-medium text-neel-800">— {rev.replyBy}</p>}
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
