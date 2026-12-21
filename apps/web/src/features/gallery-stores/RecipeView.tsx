'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useSiteActions } from '@/core/api/site-provider';
import { useLocale } from '@/core/i18n/locale-provider';
import type { RecipeItem } from '@/features/gallery-stores/recipes.data';
import { IconArrowRight } from '@/shared/components/Icons';

export function RecipeView({ recipe }: { recipe: RecipeItem }) {
  const { locale, t } = useLocale();
  const { openLeadPopup } = useSiteActions();

  const ingredients = locale === 'hi' ? recipe.ingredientsHi : recipe.ingredientsEn;
  const steps = locale === 'hi' ? recipe.stepsHi : recipe.stepsEn;

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-16">
      <Link
        href="/#gallery"
        className="text-sm font-semibold text-neel-900 underline underline-offset-4"
      >
        ← {t('Back to Cook with Agahani', 'वापस जाएं')}
      </Link>

      <article className="mt-6 overflow-hidden rounded-2xl border border-ink-200 bg-white">
        <div className="relative aspect-[16/9] w-full bg-paper-100">
          <Image
            src={recipe.image}
            alt={locale === 'hi' ? recipe.titleHi : recipe.titleEn}
            fill
            priority
            className="object-cover"
          />
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-dhaan-700 tabular-nums">
            <span>
              {recipe.prepMinutes} {t('minutes', 'मिनट')}
            </span>
            <span>·</span>
            <span>{t(`Serves ${recipe.servings}`, `${recipe.servings} लोगों के लिए`)}</span>
            <span>·</span>
            <span>{locale === 'hi' ? recipe.productLabelHi : recipe.productLabelEn}</span>
          </div>

          <h1 className="mt-2 font-display text-3xl text-neel-900 sm:text-4xl">
            {locale === 'hi' ? recipe.titleHi : recipe.titleEn}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-700">
            {locale === 'hi' ? recipe.summaryHi : recipe.summaryEn}
          </p>

          <div className="mt-8 grid gap-8 border-t border-ink-200 pt-8 md:grid-cols-[1fr_1.4fr]">
            <div>
              <h2 className="font-display text-2xl text-neel-900">{t('Ingredients', 'सामग्री')}</h2>
              <ul className="mt-3 space-y-2 text-sm text-ink-800">
                {ingredients.map((item) => (
                  <li key={item} className="border-b border-ink-100 pb-2">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="font-display text-2xl text-neel-900">{t('Method', 'बनाने की विधि')}</h2>
              <ol className="mt-3 space-y-4 text-sm leading-relaxed text-ink-800">
                {steps.map((step, idx) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-neel-900 text-xs font-semibold text-haldi-400 tabular-nums">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-haldi-200 bg-haldi-50 p-5">
            <div>
              <p className="text-sm font-semibold text-neel-900">
                {t(`Cooked with ${recipe.productLabelEn}`, `${recipe.productLabelHi} से बना`)}
              </p>
              <p className="text-xs text-ink-600">
                {t(
                  'Milling date printed on the front; batch lab report on /tests.',
                  'पैकेट पर पिसाई की तारीख और /tests पर लैब रिपोर्ट।',
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                openLeadPopup({
                  prefillProduct: recipe.productSlug,
                  initialStep: 1,
                  source: 'PRODUCT_CARD',
                })
              }
              className="btn-press inline-flex h-11 items-center gap-2 rounded-lg bg-haldi-500 px-5 text-sm font-semibold text-neel-950 hover:bg-haldi-400"
            >
              <span>{t('Get this staple delivered', 'यह अनाज घर मँगवाएं')}</span>
              <IconArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </article>
    </main>
  );
}
