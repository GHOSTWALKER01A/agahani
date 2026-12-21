'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { PublicFarmerStory, PublicLabReport, PublicReview } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { useSiteActions } from '@/core/api/site-provider';
import { FALLBACK_FARMER_STORIES } from '@/features/hero/fallbacks.data';
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconPause,
  IconPlay,
  IconShieldCheck,
} from '@/shared/components/Icons';
import { FarmerStoryModal } from './FarmerStoryModal';
import { buildHeroSlides } from './hero-slides';
import { HeroSlideCard } from './HeroSlideCard';

interface HeroSectionProps {
  stories: PublicFarmerStory[];
  reviews?: PublicReview[];
  reports?: PublicLabReport[];
  sampleMillingDate: string;
  sampleBatchCode: string;
}

const AUTOPLAY_INTERVAL_MS = 3000;

export function HeroSection({
  stories,
  reviews = [],
  reports = [],
  sampleMillingDate,
  sampleBatchCode,
}: HeroSectionProps) {
  const { locale, t } = useLocale();
  const { openLeadPopup } = useSiteActions();
  const stripRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  const [activeStory, setActiveStory] = useState<PublicFarmerStory | null>(null);
  const slides = useMemo(
    () => buildHeroSlides(stories, reviews, reports),
    [stories, reviews, reports],
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onMq = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onMq);

    const onVisibility = () => setTabHidden(document.visibilityState === 'hidden');
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      mq.removeEventListener('change', onMq);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const isAutoPlaying =
    slides.length > 1 &&
    !userPaused &&
    !hoverPaused &&
    !focusPaused &&
    !tabHidden &&
    !reducedMotion &&
    !activeStory;

  useEffect(() => {
    if (!isAutoPlaying) return;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, AUTOPLAY_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [isAutoPlaying, activeIndex, slides.length]);

  const safeIndex = activeIndex % slides.length;
  const activeSlide = slides[safeIndex]!;
  const leadFarmer = stories[0] ?? FALLBACK_FARMER_STORIES[0];

  const stepSlide = (delta: -1 | 1) => {
    setActiveIndex((prev) => (prev + delta + slides.length) % slides.length);
  };

  const parsedDate = new Date(sampleMillingDate);
  const day = Number.isNaN(parsedDate.getTime())
    ? '21'
    : parsedDate.toLocaleDateString('en-IN', { day: 'numeric' });
  const monthYear = Number.isNaN(parsedDate.getTime())
    ? 'Nov 2026'
    : parsedDate.toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
        month: 'short',
        year: 'numeric',
      });

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section id="top" className="bg-paper-50">
      <div
        className="grid min-w-0 bg-neel-900 text-white lg:min-h-[680px] lg:grid-cols-[42fr_58fr]"
        aria-roledescription="carousel"
        aria-label={t(
          'Farmers, consumers and lab reports showcase',
          'किसान, ग्राहक और लैब रिपोर्ट झलक',
        )}
        onMouseEnter={() => setHoverPaused(true)}
        onMouseLeave={() => setHoverPaused(false)}
        onFocusCapture={() => setFocusPaused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusPaused(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            stepSlide(-1);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            stepSlide(1);
          }
        }}
      >
        <div
          className="relative aspect-video w-full min-w-0 overflow-hidden bg-neel-950 lg:order-2 lg:aspect-auto lg:min-h-[680px]"
          aria-live="off"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const dx = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) > 40) stepSlide(dx < 0 ? 1 : -1);
          }}
        >
          {slides.map((slide, idx) => {
            const isActive = idx === safeIndex;
            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-500 ease-out ${
                  isActive ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
                }`}
              >
                <Image
                  src={slide.imageSrc}
                  alt={locale === 'hi' ? slide.imageAltHi : slide.imageAltEn}
                  fill
                  priority={idx === 0}
                  loading={idx === 0 ? undefined : 'eager'}
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className={`object-cover ${slide.imagePosition}`}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neel-950/80 via-neel-950/15 to-neel-950/25 lg:bg-gradient-to-r lg:from-neel-900/55 lg:via-transparent lg:to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-56 bg-gradient-to-t from-neel-950/85 to-transparent lg:block" />
              </div>
            );
          })}

          <div className="absolute top-3 right-3 z-20 flex items-center gap-2 sm:top-5 sm:right-5">
            <span className="rounded-full border border-white/20 bg-neel-950/75 px-3 py-1 text-xs font-semibold text-neel-100 tabular-nums backdrop-blur-sm">
              {String(safeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={
                userPaused
                  ? t('Resume auto-switch', 'स्लाइड चलाएं')
                  : t('Pause auto-switch', 'स्लाइड रोकें')
              }
              aria-pressed={userPaused}
              className="inline-flex size-8 items-center justify-center rounded-full border border-white/20 bg-neel-950/75 text-white backdrop-blur-sm hover:border-haldi-400 hover:text-haldi-400"
            >
              {userPaused ? <IconPlay className="size-3.5" /> : <IconPause className="size-3.5" />}
            </button>
          </div>

          <div className="absolute bottom-6 left-6 z-20 hidden max-w-[calc(100%-250px)] lg:block">
            <HeroSlideCard
              slide={activeSlide}
              locale={locale}
              onOpenStory={(st) => setActiveStory(st)}
              variant="overlay"
            />
          </div>

          <div className="absolute right-3 bottom-3 left-3 z-20 flex items-center justify-between gap-3 lg:right-6 lg:bottom-6 lg:left-auto lg:justify-end">
            <div
              className="flex items-center gap-1.5"
              role="tablist"
              aria-label={t('Select slide', 'स्लाइड चुनें')}
            >
              {slides.map((s, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`${idx + 1}. ${locale === 'hi' ? s.badgeHi : s.badgeEn}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`relative h-1.5 overflow-hidden rounded-full transition-all ${
                      isActive ? 'w-7 bg-white/35' : 'w-2 bg-white/40 hover:bg-white/70'
                    }`}
                  >
                    {isActive && (
                      <span
                        key={`${safeIndex}-${isAutoPlaying ? 'run' : 'hold'}`}
                        className={`block h-full w-full rounded-full bg-haldi-400 ${
                          isAutoPlaying ? 'hero-progress-bar' : ''
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepSlide(-1)}
                aria-label={t('Previous slide', 'पिछली स्लाइड')}
                className="inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-neel-950/75 text-white backdrop-blur-sm hover:border-haldi-400 hover:text-haldi-400"
              >
                <IconChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => stepSlide(1)}
                aria-label={t('Next slide', 'अगली स्लाइड')}
                className="inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-neel-950/75 text-white backdrop-blur-sm hover:border-haldi-400 hover:text-haldi-400"
              >
                <IconChevronRight className="size-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-between px-5 py-8 sm:px-8 sm:py-10 lg:order-1 lg:px-12 lg:py-12">
          <div>
            <h1 className="font-display text-[clamp(2.1rem,4.1vw,3.75rem)] leading-[1.06] tracking-[-0.015em] text-white">
              {t(
                'Grown by people you can name. Milled on a date you can read.',
                'जिन किसानों ने उगाया, उनका नाम जानिए। जिस दिन पिसा, वह तारीख पढ़िए।',
              )}
            </h1>
            <p className="mt-5 max-w-[44ch] text-lg leading-relaxed text-neel-100">
              {t(
                'Everyday rice, dal, besan, sattu and makhana from Bihar and Jharkhand FPOs — batch-dated on the front and lab-checked before sale.',
                'बिहार और झारखंड के किसान समूहों से चावल, दाल, बेसन, सत्तू और मखाना — पैकेट पर पिसाई की तारीख और हर बैच की लैब जांच।',
              )}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openLeadPopup({ initialStep: 1, source: 'POPUP' })}
                className="btn-press inline-flex h-12 items-center gap-2 rounded-lg bg-haldi-500 px-6 text-base font-semibold text-neel-950 hover:bg-haldi-400"
              >
                <span>{t('Get Agahani delivered', 'अगहनी घर मँगवाएं')}</span>
                <IconArrowRight className="size-4" />
              </button>
              {leadFarmer && (
                <button
                  type="button"
                  onClick={() => setActiveStory(activeSlide.story ?? leadFarmer)}
                  className="btn-press inline-flex h-12 items-center gap-2 rounded-lg border border-neel-300/60 bg-neel-800/60 px-5 text-base font-medium text-white hover:border-haldi-400 hover:bg-neel-800"
                >
                  <IconPlay className="size-4 text-haldi-400" />
                  <span>{t('Watch their story', 'उनकी कहानी देखें')}</span>
                </button>
              )}
            </div>

            <div className="mt-6 lg:hidden">
              <HeroSlideCard
                slide={activeSlide}
                locale={locale}
                onOpenStory={(st) => setActiveStory(st)}
                variant="inline"
              />
            </div>
          </div>

          <div className="mt-8 flex items-center gap-4 border-t border-neel-800 pt-5">
            <div className="stamp-seal flex size-20 shrink-0 flex-col items-center justify-center rounded-full border-2 border-haldi-400 bg-neel-950/80 text-center text-haldi-400">
              <span className="text-[10px] font-medium uppercase tracking-wider text-neel-200">
                {t('Milled', 'पिसाई')}
              </span>
              <span className="font-display text-2xl leading-none tabular-nums">{day}</span>
              <span className="text-[11px] font-medium tabular-nums">{monthYear}</span>
            </div>
            <div className="text-sm text-neel-100">
              <p className="font-semibold text-white">
                {t(`Current sattu batch ${sampleBatchCode}`, `मौजूदा सत्तू बैच ${sampleBatchCode}`)}
              </p>
              <p className="mt-0.5 text-neel-200">
                {t(
                  'Every pack carries its exact milling date and QR link to the NABL lab report.',
                  'हर पैकेट पर पिसाई की तारीख और NABL लैब रिपोर्ट का क्यूआर कोड छपा है।',
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div id="our-farmers" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-16">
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
