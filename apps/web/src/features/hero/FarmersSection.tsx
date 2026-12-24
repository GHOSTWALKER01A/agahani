'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { PublicFarmerStory } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconPlay,
  IconShieldCheck,
} from '@/shared/components/Icons';
import { FarmerStoryModal } from './FarmerStoryModal';

export function FarmersSection({ stories }: { stories: PublicFarmerStory[] }) {
  const { locale, t } = useLocale();
  const stripRef = useRef<HTMLDivElement>(null);
  const [activeStory, setActiveStory] = useState<PublicFarmerStory | null>(null);

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section id="our-farmers" className="bg-paper-50">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
              {t('Farmers who grow your staples', 'वे किसान जो आपका अनाज उगाते हैं')}
            </h2>
            <p className="mt-2 max-w-[60ch] text-base text-ink-600">
              {t(
                'Every lot is bought through registered Farmer Producer Organisations with written consent to share their story.',
                'हर खेप पंजीकृत किसान उत्पादक संगठनों (FPO) से खरीदी जाती है। हर कहानी किसान की लिखित सहमति से साझा की गई है।',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollStrip(-1)}
              aria-label={t('Previous farmer story', 'पिछला किसान कार्ड')}
              className="inline-flex size-11 items-center justify-center rounded-lg border border-ink-300 bg-white text-neel-900 hover:bg-paper-100"
            >
              <IconChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollStrip(1)}
              aria-label={t('Next farmer story', 'अगला किसान कार्ड')}
              className="inline-flex size-11 items-center justify-center rounded-lg border border-ink-300 bg-white text-neel-900 hover:bg-paper-100"
            >
              <IconChevronRight className="size-5" />
            </button>
            <Link
              href="/farmers"
              className="ml-1 inline-flex h-11 items-center gap-1.5 rounded-lg border border-neel-900 px-4 text-sm font-semibold text-neel-900 hover:bg-neel-50"
            >
              <span>{t('Meet all our farmers', 'सभी किसानों से मिलें')}</span>
              <IconArrowRight className="size-4" />
            </Link>
          </div>
        </div>

        <div
          ref={stripRef}
          className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible"
        >
          {stories.slice(0, 4).map((story) => (
            <article
              key={story.id}
              className="card-lift flex w-[82vw] max-w-[320px] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-ink-200 bg-white lg:w-auto lg:max-w-none"
            >
              <button
                type="button"
                onClick={() => setActiveStory(story)}
                className="photo-zoom group relative aspect-[4/5] w-full overflow-hidden bg-paper-100 text-left"
                aria-label={t(
                  `Watch story of ${story.farmerName}`,
                  `${story.farmerNameHi ?? story.farmerName} की कहानी देखें`,
                )}
              >
                <Image
                  src={story.portraitUrl}
                  alt={t(
                    `Portrait of ${story.farmerName} from ${story.villageOrBlock}, ${story.district}`,
                    `${story.villageOrBlock}, ${story.district} के किसान ${story.farmerNameHi ?? story.farmerName} का चित्र`,
                  )}
                  fill
                  sizes="(max-width: 1024px) 320px, 25vw"
                  className="object-cover object-top"
                />
                <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-neel-950/85 px-3 py-1.5 text-xs font-medium text-white group-hover:bg-haldi-500 group-hover:text-neel-950">
                  <IconPlay className="size-3.5" />
                  <span>{t('45–90s story', 'कहानी देखें')}</span>
                </span>
              </button>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <h3 className="text-lg font-semibold text-neel-900">
                    {locale === 'hi' ? (story.farmerNameHi ?? story.farmerName) : story.farmerName},{' '}
                    <span className="font-normal text-ink-600">
                      {story.villageOrBlock}, {story.district}
                    </span>
                  </h3>
                  <p className="mt-1 text-sm font-medium text-dhaan-700">
                    {locale === 'hi' ? (story.cropLabelHi ?? story.cropLabel) : story.cropLabel}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-500">{story.fpoName}</p>

                  <blockquote className="mt-3 border-t border-ink-100 pt-3 text-sm leading-relaxed text-ink-900">
                    <p>“{story.quoteOriginal}”</p>
                    <p className="mt-1.5 text-ink-600">{story.quoteEn}</p>
                  </blockquote>
                </div>

                <p className="mt-4 inline-flex items-start gap-1.5 rounded-lg bg-dhaan-50 px-3 py-2 text-xs font-medium text-dhaan-700">
                  <IconShieldCheck className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {locale === 'hi'
                      ? (story.checkedFactHi ?? story.checkedFact)
                      : story.checkedFact}
                  </span>
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <FarmerStoryModal
        story={activeStory}
        onClose={() => setActiveStory(null)}
        showDistrictDirectoryLink
      />
    </section>
  );
}
