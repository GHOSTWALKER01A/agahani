'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { PublicFarmerStory } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { Modal } from '@/shared/components/Modal';

export function FarmerStoryModal({
  story,
  onClose,
  showDistrictDirectoryLink = true,
}: {
  story: PublicFarmerStory | null;
  onClose: () => void;
  showDistrictDirectoryLink?: boolean;
}) {
  const { locale, t } = useLocale();
  const [captionLang, setCaptionLang] = useState<'hi' | 'en'>('hi');

  return (
    <Modal
      open={Boolean(story)}
      onClose={onClose}
      headerVariant="navy"
      title={
        story
          ? `${locale === 'hi' ? (story.farmerNameHi ?? story.farmerName) : story.farmerName} · ${story.district}`
          : ''
      }
      subtitle={story?.fpoName}
      closeLabel={t('Close story player', 'वीडियो बंद करें')}
      maxWidthClass="sm:max-w-2xl"
    >
      {story && (
        <>
          <div className="relative aspect-video w-full bg-neel-950">
            {story.videoUrl ? (
              <video
                src={story.videoUrl}
                controls
                autoPlay
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="relative h-full w-full">
                <Image
                  src={story.portraitUrl}
                  alt={story.farmerName}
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
                        className={`rounded px-2 py-0.5 ${captionLang === 'hi' ? 'bg-haldi-500 font-semibold text-neel-950' : 'text-neel-100'}`}
                      >
                        हिंदी
                      </button>
                      <button
                        type="button"
                        onClick={() => setCaptionLang('en')}
                        className={`rounded px-2 py-0.5 ${captionLang === 'en' ? 'bg-haldi-500 font-semibold text-neel-950' : 'text-neel-100'}`}
                      >
                        English
                      </button>
                    </div>
                  </div>
                  <p className="text-lg font-medium leading-snug">
                    “{captionLang === 'hi' ? story.quoteOriginal : story.quoteEn}”
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-paper-50 px-5 py-4 text-sm">
            <span className="font-medium text-dhaan-700">
              {locale === 'hi' ? (story.checkedFactHi ?? story.checkedFact) : story.checkedFact}
            </span>
            {showDistrictDirectoryLink && (
              <Link
                href={`/farmers?district=${encodeURIComponent(story.district)}`}
                onClick={onClose}
                className="font-semibold text-neel-900 underline underline-offset-4"
              >
                {t(`More farmers in ${story.district}`, `${story.district} के अन्य किसान`)}
              </Link>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}
