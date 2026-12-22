'use client';

import Link from 'next/link';
import type { PublicFarmerStory } from '@agahani/shared';
import type { Locale } from '@/core/i18n/locale-provider';
import { IconArrowRight, IconFlask, IconShieldCheck, IconStar } from '@/shared/components/Icons';
import type { HeroSlide } from './hero-slides';

export function HeroSlideCard({
  slide,
  locale,
  onOpenStory,
  variant,
}: {
  slide: HeroSlide;
  locale: Locale;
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
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
        >
          {slide.category === 'lab' && <IconFlask className="size-3" />}
          {slide.category === 'farmer' && <IconShieldCheck className="size-3" />}
          <span>{badge}</span>
        </span>
        {typeof slide.rating === 'number' && (
          <span
            className="inline-flex items-center gap-0.5 text-haldi-400"
            aria-label={`${slide.rating} out of 5 stars`}
          >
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
          <Link
            href={slide.href}
            className="inline-flex items-center gap-1 font-semibold text-haldi-400 hover:underline"
          >
            <span>{cta}</span>
            <IconArrowRight className="size-3" />
          </Link>
        )}
      </div>
    </div>
  );
}
