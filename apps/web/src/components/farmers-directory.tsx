'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { PublicFarmerStory } from '@agahani/shared';
import { useLocale } from '@/lib/i18n';
import { IconArrowRight, IconClose, IconPlay, IconShieldCheck } from '@/components/icons';

interface FarmersDirectoryProps {
  stories: PublicFarmerStory[];
  initialDistrict?: string;
}

export function FarmersDirectory({ stories, initialDistrict = '' }: FarmersDirectoryProps) {
  const { locale, t } = useLocale();
  const [district, setDistrict] = useState(initialDistrict || 'all');
  const [crop, setCrop] = useState('all');
  const [activeStory, setActiveStory] = useState<PublicFarmerStory | null>(null);
  const [captionLang, setCaptionLang] = useState<'hi' | 'en'>('hi');

  const districts = useMemo(() => [...new Set(stories.map((s) => s.district))].sort(), [stories]);
  const crops = useMemo(() => [...new Set(stories.map((s) => s.cropLabel))].sort(), [stories]);

  const filtered = useMemo(() => {
    return stories.filter((s) => {
      if (district !== 'all' && s.district.toLowerCase() !== district.toLowerCase()) return false;
      if (crop !== 'all' && s.cropLabel !== crop) return false;
      return true;
    });
  }, [stories, district, crop]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink-200 pb-8">
        <div>
          <h1 className="font-display text-4xl text-neel-900 sm:text-5xl">
            {t('Meet all our partner farmers', 'हमारे सभी साझेदार किसानों से मिलें')}
          </h1>
          <p className="mt-3 max-w-[62ch] text-base text-ink-600">
            {t(
              'Every farmer portrait and quote is published with signed written consent kept in our sourcing ledger, and withdrawn within 48 hours if requested.',
              'हर किसान की तस्वीर और बात उनकी लिखित सहमति से प्रकाशित है, और अनुरोध करने पर 48 घंटे के भीतर हटा दी जाती है।',
            )}
          </p>
        </div>
        <Link href="/#our-farmers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-neel-900 underline underline-offset-4">
          <span>{t('Back to home', 'होम पर वापस जाएं')}</span>
          <IconArrowRight className="size-4" />
        </Link>
      </div>

      {/* Filters */}
      <div className="mt-8 grid gap-4 rounded-xl border border-ink-200 bg-white p-4 sm:grid-cols-2 lg:max-w-2xl">
        <label className="block">
          <span className="text-xs font-semibold text-ink-700">{t('Filter by district', 'जिला चुनें')}</span>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-sm text-ink-900"
          >
            <option value="all">{t('All districts', 'सभी जिले')}</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-ink-700">{t('Filter by crop', 'फसल चुनें')}</span>
          <select
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-sm text-ink-900"
          >
            <option value="all">{t('All crops', 'सभी फसलें')}</option>
            {crops.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Story grid */}
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((story) => (
          <article key={story.id} className="card-lift flex flex-col justify-between overflow-hidden rounded-xl border border-ink-200 bg-white">
            <button
              type="button"
              onClick={() => setActiveStory(story)}
              className="photo-zoom group relative aspect-[4/5] w-full overflow-hidden bg-paper-100 text-left"
              aria-label={t(`Watch story of ${story.farmerName}`, `${story.farmerNameHi ?? story.farmerName} की कहानी देखें`)}
            >
              <Image
                src={story.portraitUrl}
                alt={`${story.farmerName}, ${story.villageOrBlock}, ${story.district}`}
                fill
                sizes="(max-width: 1024px) 50vw, 25vw"
                className="object-cover object-top"
              />
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-neel-950/85 px-3 py-1.5 text-xs font-medium text-white group-hover:bg-haldi-500 group-hover:text-neel-950">
                <IconPlay className="size-3.5" />
                <span>{t('45–90s story', 'कहानी')}</span>
              </span>
            </button>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h2 className="text-lg font-semibold text-neel-900">
                  {locale === 'hi' ? story.farmerNameHi ?? story.farmerName : story.farmerName},{' '}
                  <span className="font-normal text-ink-600">
                    {story.villageOrBlock}, {story.district}
                  </span>
                </h2>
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

      {filtered.length === 0 && (
        <div className="mt-8 rounded-xl border border-ink-200 bg-white p-8 text-center text-sm text-ink-600">
          {t('No farmer stories match these filters yet.', 'इस फ़िल्टर से कोई किसान कहानी नहीं मिली।')}{' '}
          <button
            type="button"
            onClick={() => {
              setDistrict('all');
              setCrop('all');
            }}
            className="font-semibold text-neel-900 underline underline-offset-4"
          >
            {t('Reset filters', 'फ़िल्टर हटाएं')}
          </button>
        </div>
      )}

      {/* Story Modal */}
      {activeStory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neel-950/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveStory(null);
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="farmer-modal-h" className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-200 bg-neel-900 px-5 py-4 text-white">
              <h3 id="farmer-modal-h" className="font-display text-2xl text-haldi-400">
                {locale === 'hi' ? activeStory.farmerNameHi ?? activeStory.farmerName : activeStory.farmerName} · {activeStory.district}
              </h3>
              <button
                type="button"
                onClick={() => setActiveStory(null)}
                aria-label={t('Close story', 'बंद करें')}
                className="inline-flex size-10 items-center justify-center rounded-lg text-neel-100 hover:bg-neel-800"
              >
                <IconClose className="size-5" />
              </button>
            </div>
            <div className="relative aspect-video w-full bg-neel-950">
              <Image src={activeStory.portraitUrl} alt={activeStory.farmerName} fill className="object-cover object-top opacity-75" />
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-neel-950 via-neel-950/35 to-transparent p-6 text-white">
                <div className="mb-3 flex items-center justify-between">
                  <span className="rounded bg-haldi-500 px-2.5 py-0.5 text-xs font-semibold text-neel-950">
                    {t('Captions', 'कैप्शन')}
                  </span>
                  <div className="inline-flex rounded border border-neel-700 bg-neel-950/80 p-0.5 text-xs">
                    <button type="button" onClick={() => setCaptionLang('hi')} className={`rounded px-2 py-0.5 ${captionLang === 'hi' ? 'bg-haldi-500 text-neel-950 font-semibold' : 'text-neel-100'}`}>हिंदी</button>
                    <button type="button" onClick={() => setCaptionLang('en')} className={`rounded px-2 py-0.5 ${captionLang === 'en' ? 'bg-haldi-500 text-neel-950 font-semibold' : 'text-neel-100'}`}>English</button>
                  </div>
                </div>
                <p className="text-lg font-medium">“{captionLang === 'hi' ? activeStory.quoteOriginal : activeStory.quoteEn}”</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
