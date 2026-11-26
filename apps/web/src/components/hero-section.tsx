'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { PublicFarmerStory, PublicLabReport, PublicReview } from '@agahani/shared';
import { FALLBACK_FARMER_STORIES, FALLBACK_LAB_REPORTS, FALLBACK_REVIEWS } from '@/lib/content';
import { useLocale } from '@/lib/i18n';
import { useSiteActions } from '@/components/site-provider';
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconFlask,
  IconPause,
  IconPlay,
  IconShieldCheck,
  IconStar,
} from '@/components/icons';

interface HeroSectionProps {
  stories: PublicFarmerStory[];
  reviews?: PublicReview[];
  reports?: PublicLabReport[];
  sampleMillingDate: string;
  sampleBatchCode: string;
}

type HeroSlideCategory = 'farmer' | 'consumer' | 'lab';

interface HeroSlide {
  id: string;
  category: HeroSlideCategory;
  imageSrc: string;
  imageAltEn: string;
  imageAltHi: string;
  imagePosition: string;
  badgeEn: string;
  badgeHi: string;
  titleEn: string;
  titleHi: string;
  quoteEn: string;
  quoteHi: string;
  proofEn: string;
  proofHi: string;
  rating?: number;
  story?: PublicFarmerStory;
  href?: string;
  ctaEn?: string;
  ctaHi?: string;
}

const AUTOPLAY_INTERVAL_MS = 3000;

function formatLabFindings(report: PublicLabReport, locale: 'en' | 'hi'): string {
  const passed = report.results.filter((r) => r.passed).length;
  const highlights = report.results
    .slice(0, 2)
    .map((r) => `${locale === 'hi' ? r.parameterHi ?? r.parameter : r.parameter}: ${r.result}`)
    .join(' · ');
  return locale === 'hi'
    ? `${highlights} · ${passed}/${report.results.length} मानक पास`
    : `${highlights} · ${passed}/${report.results.length} passed`;
}

function buildHeroSlides(
  stories: PublicFarmerStory[],
  reviews: PublicReview[],
  reports: PublicLabReport[],
): HeroSlide[] {
  const s = stories.length >= 3 ? stories : FALLBACK_FARMER_STORIES;
  const rList = reviews.length >= 2 ? reviews : FALLBACK_REVIEWS.items;
  const publishedReports = reports.filter((r) => r.status === 'PUBLISHED');
  const labs = publishedReports.length >= 3 ? publishedReports : FALLBACK_LAB_REPORTS.filter((r) => r.status === 'PUBLISHED');

  const farmer0 = s[0] ?? FALLBACK_FARMER_STORIES[0]!;
  const farmer1 = s[1] ?? FALLBACK_FARMER_STORIES[1]!;
  const farmer2 = s[2] ?? FALLBACK_FARMER_STORIES[2]!;

  const revSattu = rList.find((r) => r.productSlug === 'sattu') ?? rList[0] ?? FALLBACK_REVIEWS.items[0]!;
  const revBesan = rList.find((r) => r.productSlug === 'besan') ?? rList[2] ?? rList[1] ?? FALLBACK_REVIEWS.items[2]!;

  const labSattu = labs.find((l) => l.productSlug === 'sattu') ?? labs[0] ?? FALLBACK_LAB_REPORTS[0]!;
  const labChana = labs.find((l) => l.productSlug === 'chana-dal') ?? labs[1] ?? FALLBACK_LAB_REPORTS[1]!;
  const labRice = labs.find((l) => l.productSlug === 'everyday-rice') ?? labs[2] ?? FALLBACK_LAB_REPORTS[2]!;

  return [
    {
      id: `farmer-${farmer0.id}`,
      category: 'farmer',
      imageSrc: '/images/hero-farmer-field.jpg',
      imageAltEn: 'Woman farmer winnowing newly harvested paddy grain on an earthen threshing floor at golden hour',
      imageAltHi: 'खलिहान में सुनहरी धूप में सूप से नया धान ओसाती महिला किसान',
      imagePosition: 'object-center',
      badgeEn: `Farmer · ${farmer0.district}`,
      badgeHi: `किसान · ${farmer0.district}`,
      titleEn: `${farmer0.farmerName}, ${farmer0.villageOrBlock}, ${farmer0.district}`,
      titleHi: `${farmer0.farmerNameHi ?? farmer0.farmerName}, ${farmer0.villageOrBlock}, ${farmer0.district}`,
      quoteEn: farmer0.quoteEn,
      quoteHi: farmer0.quoteOriginal,
      proofEn: farmer0.checkedFact,
      proofHi: farmer0.checkedFactHi ?? farmer0.checkedFact,
      story: farmer0,
      ctaEn: 'Watch story',
      ctaHi: 'कहानी देखें',
    },
    {
      id: `consumer-${revSattu.id}`,
      category: 'consumer',
      imageSrc: '/images/kitchen-litti-sattu.jpg',
      imageAltEn: 'Baked litti-chokha served with chilled spiced sattu sherbet in a steel glass',
      imageAltHi: 'स्टील गिलास में भुने चने का सत्तू शरबत और लिट्टी-चोखा',
      imagePosition: 'object-center',
      badgeEn: `Consumer · ${revSattu.locality}`,
      badgeHi: `ग्राहक · ${revSattu.locality}`,
      titleEn: `${revSattu.customerName}, ${revSattu.locality} · ${revSattu.productName}`,
      titleHi: `${revSattu.customerName}, ${revSattu.locality} · ${revSattu.productName}`,
      quoteEn: revSattu.body,
      quoteHi: revSattu.bodyHi ?? revSattu.body,
      proofEn: `Verified ${revSattu.source === 'STORE_QR' ? 'store pickup' : 'WhatsApp order'} · ${revSattu.monthLabel}`,
      proofHi: `सत्यापित ऑर्डर · ${revSattu.monthLabel}`,
      rating: revSattu.rating,
      href: '#reviews',
      ctaEn: 'Read reviews',
      ctaHi: 'समीक्षाएं पढ़ें',
    },
    {
      id: `lab-${labSattu.batchCode}`,
      category: 'lab',
      imageSrc: '/images/katori-sattu.jpg',
      imageAltEn: 'Freshly stone-milled roasted chana sattu inspected in a steel katori',
      imageAltHi: 'स्टील की कटोरी में ताज़ा पिसा भुना चना सत्तू',
      imagePosition: 'object-center',
      badgeEn: `NABL Lab · ${labSattu.nablCertNo}`,
      badgeHi: `NABL लैब · ${labSattu.nablCertNo}`,
      titleEn: `${labSattu.labName} · Batch ${labSattu.batchCode}`,
      titleHi: `${labSattu.labName} · बैच ${labSattu.batchCode}`,
      quoteEn: labSattu.summaryEn,
      quoteHi: labSattu.summaryHi,
      proofEn: formatLabFindings(labSattu, 'en'),
      proofHi: formatLabFindings(labSattu, 'hi'),
      href: `/tests/${encodeURIComponent(labSattu.batchCode)}`,
      ctaEn: 'Inspect lab report',
      ctaHi: 'लैब रिपोर्ट देखें',
    },
    {
      id: `farmer-${farmer1.id}`,
      category: 'farmer',
      imageSrc: '/images/farmer-ramnath.jpg',
      imageAltEn: `Portrait of ${farmer1.farmerName} from ${farmer1.villageOrBlock}, ${farmer1.district}`,
      imageAltHi: `${farmer1.villageOrBlock}, ${farmer1.district} के किसान ${farmer1.farmerNameHi ?? farmer1.farmerName}`,
      imagePosition: 'object-[50%_20%]',
      badgeEn: `Farmer · ${farmer1.district}`,
      badgeHi: `किसान · ${farmer1.district}`,
      titleEn: `${farmer1.farmerName}, ${farmer1.villageOrBlock}, ${farmer1.district}`,
      titleHi: `${farmer1.farmerNameHi ?? farmer1.farmerName}, ${farmer1.villageOrBlock}, ${farmer1.district}`,
      quoteEn: farmer1.quoteEn,
      quoteHi: farmer1.quoteOriginal,
      proofEn: farmer1.checkedFact,
      proofHi: farmer1.checkedFactHi ?? farmer1.checkedFact,
      story: farmer1,
      ctaEn: 'Watch story',
      ctaHi: 'कहानी देखें',
    },
    {
      id: `consumer-${revBesan.id}`,
      category: 'consumer',
      imageSrc: '/images/kadma-store.jpg',
      imageAltEn: 'Agahani Kadma counter with open grain trays and dated pouches on display',
      imageAltHi: 'अगहनी कदमा स्टोर का काउंटर, अनाज के नमूने और तारीख वाले पैकेट',
      imagePosition: 'object-center',
      badgeEn: `Store Consumer · ${revBesan.locality}`,
      badgeHi: `स्टोर ग्राहक · ${revBesan.locality}`,
      titleEn: `${revBesan.customerName}, ${revBesan.locality} · ${revBesan.productName}`,
      titleHi: `${revBesan.customerName}, ${revBesan.locality} · ${revBesan.productName}`,
      quoteEn: revBesan.body,
      quoteHi: revBesan.bodyHi ?? revBesan.body,
      proofEn: `Verified store pickup · ${revBesan.monthLabel}`,
      proofHi: `स्टोर से खरीद सत्यापित · ${revBesan.monthLabel}`,
      rating: revBesan.rating,
      href: '#reviews',
      ctaEn: 'Read reviews',
      ctaHi: 'समीक्षाएं पढ़ें',
    },
    {
      id: `lab-${labChana.batchCode}`,
      category: 'lab',
      imageSrc: '/images/katori-chana-dal.jpg',
      imageAltEn: 'Unpolished split desi chana dal inspected in a steel katori',
      imageAltHi: 'स्टील की कटोरी में बिना पॉलिश देसी चना दाल',
      imagePosition: 'object-center',
      badgeEn: `NABL Lab · ${labChana.nablCertNo}`,
      badgeHi: `NABL लैब · ${labChana.nablCertNo}`,
      titleEn: `${labChana.labName} · Batch ${labChana.batchCode}`,
      titleHi: `${labChana.labName} · बैच ${labChana.batchCode}`,
      quoteEn: labChana.summaryEn,
      quoteHi: labChana.summaryHi,
      proofEn: formatLabFindings(labChana, 'en'),
      proofHi: formatLabFindings(labChana, 'hi'),
      href: `/tests/${encodeURIComponent(labChana.batchCode)}`,
      ctaEn: 'Inspect lab report',
      ctaHi: 'लैब रिपोर्ट देखें',
    },
    {
      id: `farmer-${farmer2.id}`,
      category: 'farmer',
      imageSrc: '/images/farmer-kavita.jpg',
      imageAltEn: `Portrait of ${farmer2.farmerName} from ${farmer2.villageOrBlock}, ${farmer2.district}`,
      imageAltHi: `${farmer2.villageOrBlock}, ${farmer2.district} की किसान ${farmer2.farmerNameHi ?? farmer2.farmerName}`,
      imagePosition: 'object-[50%_20%]',
      badgeEn: `Farmer · ${farmer2.district}`,
      badgeHi: `किसान · ${farmer2.district}`,
      titleEn: `${farmer2.farmerName}, ${farmer2.villageOrBlock}, ${farmer2.district}`,
      titleHi: `${farmer2.farmerNameHi ?? farmer2.farmerName}, ${farmer2.villageOrBlock}, ${farmer2.district}`,
      quoteEn: farmer2.quoteEn,
      quoteHi: farmer2.quoteOriginal,
      proofEn: farmer2.checkedFact,
      proofHi: farmer2.checkedFactHi ?? farmer2.checkedFact,
      story: farmer2,
      ctaEn: 'Watch story',
      ctaHi: 'कहानी देखें',
    },
    {
      id: `lab-${labRice.batchCode}`,
      category: 'lab',
      imageSrc: '/images/katori-everyday-rice.jpg',
      imageAltEn: 'Medium-grain Swarna rice inspected in a steel katori before packing',
      imageAltHi: 'पैकिंग से पहले स्टील की कटोरी में रोज़ाना स्वर्णा चावल',
      imagePosition: 'object-center',
      badgeEn: `NABL Lab · ${labRice.nablCertNo}`,
      badgeHi: `NABL लैब · ${labRice.nablCertNo}`,
      titleEn: `${labRice.labName} · Batch ${labRice.batchCode}`,
      titleHi: `${labRice.labName} · बैच ${labRice.batchCode}`,
      quoteEn: labRice.summaryEn,
      quoteHi: labRice.summaryHi,
      proofEn: formatLabFindings(labRice, 'en'),
      proofHi: formatLabFindings(labRice, 'hi'),
      href: `/tests/${encodeURIComponent(labRice.batchCode)}`,
      ctaEn: 'Inspect lab report',
      ctaHi: 'लैब रिपोर्ट देखें',
    },
  ];
}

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
  const [captionLang, setCaptionLang] = useState<'hi' | 'en'>('hi');

  const slides = useMemo(() => buildHeroSlides(stories, reviews, reports), [stories, reviews, reports]);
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
    slides.length > 1 && !userPaused && !hoverPaused && !focusPaused && !tabHidden && !reducedMotion && !activeStory;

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
  const day = Number.isNaN(parsedDate.getTime()) ? '21' : parsedDate.toLocaleDateString('en-IN', { day: 'numeric' });
  const monthYear = Number.isNaN(parsedDate.getTime())
    ? 'Nov 2026'
    : parsedDate.toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', { month: 'short', year: 'numeric' });

  const scrollStrip = (dir: -1 | 1) => {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section id="top" className="bg-paper-50">
      {/* Hero band: full-width split (~680px desktop), Neel left panel + 8-slide documentary showcase */}
      <div
        className="grid min-w-0 bg-neel-900 text-white lg:min-h-[680px] lg:grid-cols-[42fr_58fr]"
        aria-roledescription="carousel"
        aria-label={t('Farmers, consumers and lab reports showcase', 'किसान, ग्राहक और लैब रिपोर्ट झलक')}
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
        {/* Right visual showcase (mobile-first top 16:9, desktop 58% column) */}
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

          {/* Top-right live slide counter & Pause/Play control */}
          <div className="absolute top-3 right-3 z-20 flex items-center gap-2 sm:top-5 sm:right-5">
            <span className="rounded-full border border-white/20 bg-neel-950/75 px-3 py-1 text-xs font-semibold text-neel-100 tabular-nums backdrop-blur-sm">
              {String(safeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? t('Resume auto-switch', 'स्लाइड चलाएं') : t('Pause auto-switch', 'स्लाइड रोकें')}
              aria-pressed={userPaused}
              className="inline-flex size-8 items-center justify-center rounded-full border border-white/20 bg-neel-950/75 text-white backdrop-blur-sm hover:border-haldi-400 hover:text-haldi-400"
            >
              {userPaused ? <IconPlay className="size-3.5" /> : <IconPause className="size-3.5" />}
            </button>
          </div>

          {/* Desktop floating documentary review/lab/farmer card */}
          <div className="absolute bottom-6 left-6 z-20 hidden max-w-[calc(100%-250px)] lg:block">
            <HeroSlideCard
              slide={activeSlide}
              locale={locale}
              onOpenStory={(st) => setActiveStory(st)}
              variant="overlay"
            />
          </div>

          {/* Bottom slide indicators + Prev/Next controls */}
          <div className="absolute right-3 bottom-3 left-3 z-20 flex items-center justify-between gap-3 lg:right-6 lg:bottom-6 lg:left-auto lg:justify-end">
            <div className="flex items-center gap-1.5" role="tablist" aria-label={t('Select slide', 'स्लाइड चुनें')}>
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

        {/* Left Neel Panel */}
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

            {/* Phone-only synced slide card positioned below buttons */}
            <div className="mt-6 lg:hidden">
              <HeroSlideCard
                slide={activeSlide}
                locale={locale}
                onOpenStory={(st) => setActiveStory(st)}
                variant="inline"
              />
            </div>
          </div>

          {/* Milling date stamp badge anchored at panel lower edge */}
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

      {/* Story strip: manual swipe/arrows ONLY (never auto-rotating) */}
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
                aria-label={t(`Watch story of ${story.farmerName}`, `${story.farmerNameHi ?? story.farmerName} की कहानी देखें`)}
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
                    {locale === 'hi' ? story.farmerNameHi ?? story.farmerName : story.farmerName},{' '}
                    <span className="font-normal text-ink-600">
                      {story.villageOrBlock}, {story.district}
                    </span>
                  </h3>
                  <p className="mt-1 text-sm font-medium text-dhaan-700">
                    {locale === 'hi' ? story.cropLabelHi ?? story.cropLabel : story.cropLabel}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-500">{story.fpoName}</p>

                  <blockquote className="mt-3 border-t border-ink-100 pt-3 text-sm leading-relaxed text-ink-900">
                    <p>“{story.quoteOriginal}”</p>
                    <p className="mt-1.5 text-ink-600">{story.quoteEn}</p>
                  </blockquote>
                </div>

                <p className="mt-4 inline-flex items-start gap-1.5 rounded-lg bg-dhaan-50 px-3 py-2 text-xs font-medium text-dhaan-700">
                  <IconShieldCheck className="mt-0.5 size-4 shrink-0" />
                  <span>{locale === 'hi' ? story.checkedFactHi ?? story.checkedFact : story.checkedFact}</span>
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Story Player Modal */}
      {activeStory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neel-950/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveStory(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="story-modal-title"
            className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-ink-200 bg-neel-900 px-5 py-4 text-white">
              <div>
                <h3 id="story-modal-title" className="font-display text-2xl text-haldi-400">
                  {locale === 'hi' ? activeStory.farmerNameHi ?? activeStory.farmerName : activeStory.farmerName} ·{' '}
                  {activeStory.district}
                </h3>
                <p className="text-xs text-neel-200">{activeStory.fpoName}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                aria-label={t('Close story player', 'वीडियो बंद करें')}
                className="inline-flex size-10 items-center justify-center rounded-lg text-neel-100 hover:bg-neel-800"
              >
                <IconClose className="size-5" />
              </button>
            </div>

            <div className="relative aspect-video w-full bg-neel-950">
              {activeStory.videoUrl ? (
                <video src={activeStory.videoUrl} controls autoPlay className="h-full w-full object-cover" />
              ) : (
                <div className="relative h-full w-full">
                  <Image
                    src={activeStory.portraitUrl}
                    alt={activeStory.farmerName}
                    fill
                    className="object-cover object-top opacity-75"
                  />
                  <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-neel-950 via-neel-950/30 to-transparent p-6 text-white">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="rounded bg-haldi-500 px-2.5 py-0.5 text-xs font-semibold text-neel-950">
                        {t('Field transcript & captions preview', 'खेत से संवाद (कैप्शन)')}
                      </span>
                      <div className="inline-flex rounded border border-neel-700 bg-neel-950/80 p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setCaptionLang('hi')}
                          className={`rounded px-2 py-0.5 ${captionLang === 'hi' ? 'bg-haldi-500 text-neel-950 font-semibold' : 'text-neel-100'}`}
                        >
                          हिंदी
                        </button>
                        <button
                          type="button"
                          onClick={() => setCaptionLang('en')}
                          className={`rounded px-2 py-0.5 ${captionLang === 'en' ? 'bg-haldi-500 text-neel-950 font-semibold' : 'text-neel-100'}`}
                        >
                          English
                        </button>
                      </div>
                    </div>
                    <p className="text-lg font-medium leading-snug">
                      “{captionLang === 'hi' ? activeStory.quoteOriginal : activeStory.quoteEn}”
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-paper-50 px-5 py-4 text-sm">
              <span className="text-dhaan-700 font-medium">
                {locale === 'hi' ? activeStory.checkedFactHi ?? activeStory.checkedFact : activeStory.checkedFact}
              </span>
              <Link
                href={`/farmers?district=${encodeURIComponent(activeStory.district)}`}
                onClick={() => setActiveStory(null)}
                className="font-semibold text-neel-900 underline underline-offset-4"
              >
                {t(`More farmers in ${activeStory.district}`, `${activeStory.district} के अन्य किसान`)}
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function HeroSlideCard({
  slide,
  locale,
  onOpenStory,
  variant,
}: {
  slide: HeroSlide;
  locale: 'en' | 'hi';
  onOpenStory: (story: PublicFarmerStory) => void;
  variant: 'overlay' | 'inline';
}) {
  const badge = locale === 'hi' ? slide.badgeHi : slide.badgeEn;
  const title = locale === 'hi' ? slide.titleHi : slide.titleEn;
  const quote = locale === 'hi' ? slide.quoteHi : slide.quoteEn;
  const proof = locale === 'hi' ? slide.proofHi : slide.proofEn;
  const cta = locale === 'hi' ? slide.ctaHi : slide.ctaEn;

  const badgeClass =
    slide.category === 'farmer'
      ? 'bg-dhaan-600 text-white'
      : slide.category === 'consumer'
        ? 'bg-haldi-500 text-neel-950'
        : 'border border-haldi-400/40 bg-neel-800 text-haldi-400';

  return (
    <div
      className={
        variant === 'overlay'
          ? 'max-w-md rounded-xl border border-white/15 bg-neel-950/88 p-4 text-white shadow-2xl backdrop-blur-md'
          : 'rounded-xl border border-neel-700 bg-neel-950/70 p-4 text-sm text-white'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
          {slide.category === 'lab' && <IconFlask className="size-3" />}
          {slide.category === 'farmer' && <IconShieldCheck className="size-3" />}
          <span>{badge}</span>
        </span>
        {typeof slide.rating === 'number' && (
          <span className="inline-flex items-center gap-0.5 text-haldi-400" aria-label={`${slide.rating} out of 5 stars`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <IconStar key={i} filled={i < slide.rating!} className="size-3.5" />
            ))}
          </span>
        )}
      </div>

      <p className="mt-2 text-sm font-semibold text-haldi-400">{title}</p>
      <p className="mt-1 line-clamp-3 text-sm leading-snug text-neel-50">
        {slide.category === 'lab' ? quote : `“${quote}”`}
      </p>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs">
        <span className="text-neel-200">{proof}</span>
        {slide.story && cta && (
          <button
            type="button"
            onClick={() => onOpenStory(slide.story!)}
            className="inline-flex items-center gap-1 font-semibold text-haldi-400 hover:underline"
          >
            <span>{cta}</span>
            <IconArrowRight className="size-3" />
          </button>
        )}
        {slide.href && cta && (
          <Link href={slide.href} className="inline-flex items-center gap-1 font-semibold text-haldi-400 hover:underline">
            <span>{cta}</span>
            <IconArrowRight className="size-3" />
          </Link>
        )}
      </div>
    </div>
  );
}
