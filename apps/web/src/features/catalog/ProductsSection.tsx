'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { PublicProductItem } from '@agahani/shared';
import { GI_AUTHORISED } from '@/core/config/site';
import { useLocale } from '@/core/i18n/locale-provider';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import { PackFront } from '@/features/packaging/PackFront';
import { Modal } from '@/shared/components/Modal';
import { PackComparisonModal } from './PackComparisonModal';
import { formatShortDate, formatYear, ProductCard } from './ProductCard';

interface ProductsSectionProps {
  products: PublicProductItem[];
}

export function ProductsSection({ products }: ProductsSectionProps) {
  const { locale, t } = useLocale();
  const [viewMode, setViewMode] = useState<Record<string, 'katori' | 'pack'>>({});
  const [splitOpen, setSplitOpen] = useState<Record<string, boolean>>({});
  const [compareOpen, setCompareOpen] = useState(false);
  const [zoomedSlug, setZoomedSlug] = useState<string | null>(null);

  const sampleProduct = products[5] ?? products[0];
  const sampleMilledLabel = formatShortDate(sampleProduct?.latestMillingDate ?? null, locale);

  const zoomedProd = zoomedSlug ? products.find((p) => p.slug === zoomedSlug) : undefined;
  const zoomedMeta = zoomedSlug ? PRODUCT_CATALOG.find((m) => m.slug === zoomedSlug) : undefined;

  return (
    <section id="products" className="border-t border-ink-200 bg-white py-14 lg:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
            {t(
              'Seven staples, with dates and prices in the open',
              'सात बुनियादी अनाज, पिसाई की तारीख और पूरे हिसाब के साथ',
            )}
          </h2>
          <p className="mt-2 text-base text-ink-600">
            {t(
              'Every card shows the milling date of the batch on sale today, a dated market comparison, and a direct link to that batch’s lab report.',
              'हर कार्ड पर आज बिक रहे बैच की पिसाई तारीख, बाज़ार के औसत से तुलना और उस बैच की लैब रिपोर्ट का सीधा लिंक दिया गया है।',
            )}
          </p>
        </div>

        <div className="mt-8 grid gap-4 rounded-2xl border border-ink-200 bg-paper-50 p-5 md:grid-cols-3">
          <div className="border-b border-ink-200 pb-4 md:border-r md:border-b-0 md:pr-5 md:pb-0">
            <p className="text-sm font-semibold text-neel-900">
              {t('Milled recently', 'ताज़ा बैच की पिसाई')}
            </p>
            <p className="mt-1 text-sm text-ink-700">
              {t(
                `Current batch milled on ${sampleMilledLabel} — days counted live on every pack.`,
                `मौजूदा बैच ${sampleMilledLabel} को पिसा — हर कार्ड पर दिन दर्ज।`,
              )}
            </p>
          </div>
          <div className="border-b border-ink-200 pb-4 md:border-r md:border-b-0 md:px-3 md:pb-0">
            <p className="text-sm font-semibold text-neel-900">
              {t('Delivered on fixed days', 'तय दिनों पर डिलीवरी')}
            </p>
            <p className="mt-1 text-sm text-ink-700">
              {t(
                'Kadma & Sonari: Tuesday and Friday. Check your pincode above before ordering.',
                'कदमा और सोनारी: मंगलवार और शुक्रवार। ऑर्डर से पहले अपना पिनकोड जांचें।',
              )}
            </p>
          </div>
          <div className="md:pl-3">
            <p className="text-sm font-semibold text-neel-900">
              {t('Tested every batch', 'हर बैच की जांच')}
            </p>
            <p className="mt-1 text-sm text-ink-700">
              {t(
                'Moisture at the mill for every lot; NABL full lab panels on ',
                'हर लॉट की मिल पर नमी जांच; मासिक NABL लैब रिपोर्ट ',
              )}
              <Link
                href="/tests"
                className="font-semibold text-neel-900 underline underline-offset-4"
              >
                /tests
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {products.map((prod) => (
            <ProductCard
              key={prod.slug}
              prod={prod}
              mode={viewMode[prod.slug] ?? 'katori'}
              splitExpanded={Boolean(splitOpen[prod.slug])}
              onChangeMode={(next) => setViewMode((v) => ({ ...v, [prod.slug]: next }))}
              onToggleSplit={() => setSplitOpen((s) => ({ ...s, [prod.slug]: !s[prod.slug] }))}
              onZoomPack={() => setZoomedSlug(prod.slug)}
              onOpenCompare={() => setCompareOpen(true)}
            />
          ))}
        </div>
      </div>

      <Modal
        open={Boolean(zoomedProd && zoomedMeta)}
        onClose={() => setZoomedSlug(null)}
        headerVariant="plain"
        title={
          zoomedProd && zoomedMeta
            ? `${locale === 'hi' ? zoomedMeta.nameHi : zoomedMeta.nameEn} · ${zoomedProd.packSizeLabel}`
            : ''
        }
        closeLabel={t('Close pack preview', 'पैकेट झलक बंद करें')}
        maxWidthClass="sm:max-w-md"
        bodyClassName="bg-[#F4EFE4] p-5"
      >
        {zoomedProd && zoomedMeta && (
          <div className="mx-auto aspect-[2/3] w-full max-w-[360px] overflow-hidden rounded-[5px] shadow-[0_18px_40px_-14px_rgba(20,29,59,0.5)]">
            <PackFront
              slug={zoomedMeta.slug}
              nameEn={zoomedMeta.nameEn}
              nameHi={zoomedMeta.nameHi}
              packSizeLabel={zoomedProd.packSizeLabel}
              packSizeKg={zoomedProd.packSizeKg}
              sourcingDistrict={zoomedProd.sourcingDistrict ?? zoomedMeta.sourcingDistrict}
              milledDayMonth={formatShortDate(zoomedProd.latestMillingDate, locale)}
              milledYear={formatYear(zoomedProd.latestMillingDate)}
              mrpInr={zoomedProd.mrpInr}
              pricePerKgInr={zoomedProd.pricePerKgInr}
              sellingPriceInr={zoomedProd.sellingPriceInr}
              showGiBadge={GI_AUTHORISED && zoomedMeta.giOnly}
              locale={locale}
            />
          </div>
        )}
      </Modal>

      <PackComparisonModal open={compareOpen} onClose={() => setCompareOpen(false)} />
    </section>
  );
}
