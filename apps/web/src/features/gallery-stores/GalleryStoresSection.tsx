'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { PublicNetwork, PublicStore } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { GALLERY_PHOTOS, type GalleryPhoto } from '@/features/gallery-stores/gallery.data';
import { RECIPES } from '@/features/gallery-stores/recipes.data';
import { IconArrowRight, IconClose, IconPin, IconShare } from '@/shared/components/Icons';
import { Modal } from '@/shared/components/Modal';
import { PartnerForm } from './PartnerForm';

interface GalleryStoresSectionProps {
  stores: PublicStore[];
  network: PublicNetwork;
}

type ThemeFilter = 'all' | GalleryPhoto['theme'];

export function GalleryStoresSection({ stores, network }: GalleryStoresSectionProps) {
  const { locale, t } = useLocale();
  const [theme, setTheme] = useState<ThemeFilter>('all');
  const [lightbox, setLightbox] = useState<GalleryPhoto | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const themes: { id: ThemeFilter; label: string }[] = [
    { id: 'all', label: t('All', 'सभी') },
    { id: 'mithila', label: t('Mithila art', 'मिथिला कला') },
    { id: 'fields', label: t('Fields and farmers', 'खेत और किसान') },
    { id: 'mill', label: t('The mill', 'मिल') },
    { id: 'store', label: t('Kadma store', 'कदमा स्टोर') },
    { id: 'kitchen', label: t('Kitchen', 'रसोई') },
    { id: 'festivals', label: t('Festivals', 'त्योहार') },
  ];

  const photos = useMemo(
    () => (theme === 'all' ? GALLERY_PHOTOS : GALLERY_PHOTOS.filter((p) => p.theme === theme)),
    [theme],
  );

  const sharePhoto = async (photo: GalleryPhoto) => {
    const shareUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/#gallery` : 'https://agahani.in';
    const title = locale === 'hi' ? photo.titleHi : photo.titleEn;
    if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator
        .share({ title: 'Agahani', text: title, url: shareUrl })
        .catch(() => undefined);
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(`${title} — ${shareUrl}`).catch(() => undefined);
      setCopiedId(photo.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <>
      <section id="gallery" className="border-t border-ink-200 bg-paper-50 py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
                {t(
                  'Mithila, the mill, and Bihari-Jharkhandi kitchens',
                  'मिथिला कला, हमारी मिल और रसोई',
                )}
              </h2>
              <p className="mt-2 max-w-[60ch] text-base text-ink-600">
                {t(
                  'Every photograph is credited with where and when it was made. Tap any frame to inspect it full screen.',
                  'हर तस्वीर के साथ स्थान, समय और कलाकार/फोटोग्राफर का श्रेय दर्ज है। बड़े रूप में देखने के लिए किसी भी तस्वीर पर टैप करें।',
                )}
              </p>
            </div>
          </div>

          <div
            className="mt-6 flex flex-wrap gap-2"
            role="group"
            aria-label={t('Filter gallery by theme', 'विषय के अनुसार चुनें')}
          >
            {themes.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id)}
                aria-pressed={theme === item.id}
                className={`h-9 rounded-full border px-3.5 text-sm font-medium transition-colors ${
                  theme === item.id
                    ? 'border-neel-900 bg-neel-900 text-white'
                    : 'border-ink-300 bg-white text-ink-700 hover:border-neel-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="mt-8 columns-2 gap-4 space-y-4 lg:columns-3 lg:gap-5 lg:space-y-5">
            {photos.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightbox(photo)}
                className="photo-zoom group relative block w-full break-inside-avoid overflow-hidden rounded-xl border border-ink-200 bg-white text-left"
                aria-label={locale === 'hi' ? photo.titleHi : photo.titleEn}
              >
                <div className={`relative w-full ${photo.aspect}`}>
                  <Image
                    src={photo.src}
                    alt={locale === 'hi' ? photo.titleHi : photo.titleEn}
                    fill
                    sizes="(max-width: 1024px) 50vw, 33vw"
                    className="object-cover"
                  />
                </div>
              </button>
            ))}
          </div>

          <div className="mt-14 border-t border-ink-200 pt-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl text-neel-900 sm:text-3xl">
                  {t('Cook with Agahani', 'अगहनी के साथ पकाएं')}
                </h3>
                <p className="mt-1 text-sm text-ink-600">
                  {t(
                    'Traditional dishes from Bihar and Jharkhand, written for taste and kitchen craft.',
                    'बिहार और झारखंड के पारंपरिक व्यंजन — स्वाद और पकाने की सही विधि।',
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {RECIPES.map((rec) => (
                <Link
                  key={rec.slug}
                  href={`/recipes/${rec.slug}`}
                  className="card-lift photo-zoom flex flex-col overflow-hidden rounded-xl border border-ink-200 bg-white"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-paper-100">
                    <Image
                      src={rec.image}
                      alt={locale === 'hi' ? rec.titleHi : rec.titleEn}
                      fill
                      sizes="(max-width: 1024px) 50vw, 25vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-xs font-medium text-dhaan-700 tabular-nums">
                        {rec.prepMinutes} {t('min', 'मिनट')} ·{' '}
                        {locale === 'hi' ? rec.productLabelHi : rec.productLabelEn}
                      </p>
                      <h4 className="mt-1 text-base font-semibold text-neel-900">
                        {locale === 'hi' ? rec.titleHi : rec.titleEn}
                      </h4>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-neel-900">
                      <span>{t('Read recipe', 'विधि पढ़ें')}</span>
                      <IconArrowRight className="size-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-12 grid gap-4 rounded-2xl border border-ink-200 bg-white p-6 sm:grid-cols-3">
            <div>
              <p className="font-display text-3xl text-neel-900 tabular-nums">
                {network.farmers.toLocaleString('en-IN')}
              </p>
              <p className="text-sm text-ink-600">
                {t('Partner farmers onboarded', 'पंजीकृत साझेदार किसान')}
              </p>
            </div>
            <div>
              <p className="font-display text-3xl text-neel-900 tabular-nums">
                {network.villages.toLocaleString('en-IN')}
              </p>
              <p className="text-sm text-ink-600">
                {t('Villages across sourcing FPOs', 'एफपीओ से जुड़े गाँव')}
              </p>
            </div>
            <div>
              <p className="font-display text-3xl text-neel-900 tabular-nums">
                {network.batchesTested.toLocaleString('en-IN')}
              </p>
              <p className="text-sm text-ink-600">
                {t('Batches tested and logged', 'जांचे गए और दर्ज बैच')}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="stores" className="border-t border-ink-200 bg-white py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
              {t('Visit our stores in Jamshedpur', 'जमशेदपुर में हमारे स्टोर पर आएं')}
            </h2>
            <p className="mt-2 text-base text-ink-600">
              {t(
                'Inspect the grains in person, taste roasted chana sattu sherbet, or pick up your pouch directly from the shelf.',
                'स्टोर पर आकर अनाज खुद देखें, सत्तू शरबत चखें या सीधे शेल्फ से पैकेट लें।',
              )}
            </p>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stores.map((s) => (
              <article key={s.id} className="rounded-2xl border border-ink-200 bg-paper-50 p-6">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xl font-semibold text-neel-900">{s.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      s.status === 'OPERATIONAL'
                        ? 'bg-dhaan-50 text-dhaan-700'
                        : 'bg-haldi-100 text-haldi-700'
                    }`}
                  >
                    {s.status === 'OPERATIONAL'
                      ? t('Open now', 'खुला है')
                      : t('Opening soon', 'जल्द खुल रहा है')}
                  </span>
                </div>
                <p className="mt-2 text-sm text-ink-700">
                  {[s.addressLine, s.locality, s.city].filter(Boolean).join(', ')} {s.pincode}
                </p>
                <p className="mt-2 text-xs text-ink-500">
                  {t('Tuesday–Sunday, 9:00 am – 8:00 pm', 'मंगलवार–रविवार, सुबह 9:00 – रात 8:00')}
                </p>
                <a
                  href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${s.addressLine} ${s.locality ?? ''} ${s.city}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-neel-900 underline underline-offset-4"
                >
                  <IconPin className="size-4 text-sindoor-600" />
                  <span>{t('See directions', 'रास्ता देखें')}</span>
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="partner" className="border-t border-ink-200 bg-paper-50 py-14 lg:py-16">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.35fr]">
          <div>
            <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
              {t('Sell with us', 'हमारे साथ बेचें')}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-700">
              {t(
                'FPOs and farmers growing paddy, chana, arhar or makhana in Bihar and Jharkhand: tell us what you grow. We agree a price before harvest, weigh transparently, and pay on schedule.',
                'बिहार और झारखंड में धान, चना, अरहर या मखाना उगाने वाले किसान और एफपीओ: हमें बताएं आप क्या उगाते हैं। हम कटाई से पहले दाम तय करते हैं और समय पर भुगतान करते हैं।',
              )}
            </p>
            <p className="mt-3 text-sm text-ink-600">
              {t(
                'Neighbourhood stores in Jamshedpur and Ranchi that want to stock Agahani can write to us here too.',
                'जमशेदपुर और रांची के जो स्टोर अगहनी के पैकेट रखना चाहते हैं, वे भी यहाँ लिख सकते हैं।',
              )}
            </p>
          </div>
          <div className="rounded-2xl border border-ink-200 bg-white p-6">
            <PartnerForm />
          </div>
        </div>
      </section>

      <Modal
        open={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        headerVariant="none"
        maxWidthClass="sm:max-w-3xl"
      >
        {lightbox && (
          <>
            <div className="relative aspect-[4/3] w-full bg-neel-950">
              <Image
                src={lightbox.src}
                alt={locale === 'hi' ? lightbox.titleHi : lightbox.titleEn}
                fill
                className="object-contain"
              />
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label={t('Close image', 'तस्वीर बंद करें')}
                className="absolute top-3 right-3 inline-flex size-10 items-center justify-center rounded-full bg-neel-950/80 text-white hover:bg-neel-900"
              >
                <IconClose className="size-5" />
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="text-base font-medium text-ink-900">
                  {locale === 'hi' ? lightbox.titleHi : lightbox.titleEn}
                </p>
                <p className="mt-1 text-xs text-ink-500">
                  {locale === 'hi' ? lightbox.creditHi : lightbox.creditEn} · {lightbox.whereWhen}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {lightbox.recipeSlug && (
                  <Link
                    href={`/recipes/${lightbox.recipeSlug}`}
                    onClick={() => setLightbox(null)}
                    className="inline-flex h-10 items-center rounded-lg bg-haldi-500 px-4 text-sm font-semibold text-neel-950"
                  >
                    {t('View recipe', 'रेसिपी देखें')}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void sharePhoto(lightbox)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-ink-300 px-3.5 text-sm font-medium text-neel-900 hover:bg-paper-50"
                >
                  <IconShare className="size-4" />
                  <span>
                    {copiedId === lightbox.id ? t('Copied', 'कॉपी हुआ') : t('Share', 'साझा करें')}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
