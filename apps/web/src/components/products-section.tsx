'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { PublicProductItem } from '@agahani/shared';
import { GI_AUTHORISED, PRODUCT_CATALOG, whatsappUrl } from '@/lib/content';
import { useLocale } from '@/lib/i18n';
import { useSiteActions } from '@/components/site-provider';
import { PackFront } from '@/components/pack-front';
import { IconArrowRight, IconClose, IconFlask, IconShieldCheck, IconWhatsApp } from '@/components/icons';

interface ProductsSectionProps {
  products: PublicProductItem[];
}

function daysSince(isoDate: string | null): number {
  if (!isoDate) return 4;
  const diff = Math.floor((Date.now() - new Date(isoDate).getTime()) / 86_400_000);
  return Number.isFinite(diff) && diff >= 0 ? diff : 4;
}

function formatShortDate(isoDate: string | null, locale: 'en' | 'hi'): string {
  if (!isoDate) return '21 Nov';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });
}

function formatYear(isoDate: string | null): string {
  if (!isoDate) return '2026';
  const d = new Date(isoDate);
  return Number.isNaN(d.getTime()) ? '2026' : String(d.getFullYear());
}

export function ProductsSection({ products }: ProductsSectionProps) {
  const { locale, t } = useLocale();
  const { openLeadPopup } = useSiteActions();
  const [viewMode, setViewMode] = useState<Record<string, 'katori' | 'pack'>>({});
  const [splitOpen, setSplitOpen] = useState<Record<string, boolean>>({});
  const [compareOpen, setCompareOpen] = useState(false);
  const [zoomedSlug, setZoomedSlug] = useState<string | null>(null);

  const sampleProduct = products[5] ?? products[0];
  const sampleMilledLabel = formatShortDate(sampleProduct?.latestMillingDate ?? null, locale);

  return (
    <section id="products" className="border-t border-ink-200 bg-white py-14 lg:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl text-neel-900 sm:text-4xl">
            {t('Seven staples, with dates and prices in the open', 'सात बुनियादी अनाज, पिसाई की तारीख और पूरे हिसाब के साथ')}
          </h2>
          <p className="mt-2 text-base text-ink-600">
            {t(
              'Every card shows the milling date of the batch on sale today, a dated market comparison, and a direct link to that batch’s lab report.',
              'हर कार्ड पर आज बिक रहे बैच की पिसाई तारीख, बाज़ार के औसत से तुलना और उस बैच की लैब रिपोर्ट का सीधा लिंक दिया गया है।',
            )}
          </p>
        </div>

        {/* Three promises, each with its proof (Section 5) */}
        <div className="mt-8 grid gap-4 rounded-2xl border border-ink-200 bg-paper-50 p-5 md:grid-cols-3">
          <div className="border-b border-ink-200 pb-4 md:border-r md:border-b-0 md:pr-5 md:pb-0">
            <p className="text-sm font-semibold text-neel-900">{t('Milled recently', 'ताज़ा बैच की पिसाई')}</p>
            <p className="mt-1 text-sm text-ink-700">
              {t(`Current batch milled on ${sampleMilledLabel} — days counted live on every pack.`, `मौजूदा बैच ${sampleMilledLabel} को पिसा — हर कार्ड पर दिन दर्ज।`)}
            </p>
          </div>
          <div className="border-b border-ink-200 pb-4 md:border-r md:border-b-0 md:px-3 md:pb-0">
            <p className="text-sm font-semibold text-neel-900">{t('Delivered on fixed days', 'तय दिनों पर डिलीवरी')}</p>
            <p className="mt-1 text-sm text-ink-700">
              {t('Kadma & Sonari: Tuesday and Friday. Check your pincode above before ordering.', 'कदमा और सोनारी: मंगलवार और शुक्रवार। ऑर्डर से पहले अपना पिनकोड जांचें।')}
            </p>
          </div>
          <div className="md:pl-3">
            <p className="text-sm font-semibold text-neel-900">{t('Tested every batch', 'हर बैच की जांच')}</p>
            <p className="mt-1 text-sm text-ink-700">
              {t('Moisture at the mill for every lot; NABL full lab panels on ', 'हर लॉट की मिल पर नमी जांच; मासिक NABL लैब रिपोर्ट ')}
              <Link href="/tests" className="font-semibold text-neel-900 underline underline-offset-4">
                /tests
              </Link>
              .
            </p>
          </div>
        </div>

        {/* 7 Product Cards */}
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {products.map((prod) => {
            const meta = PRODUCT_CATALOG.find((m) => m.slug === prod.slug)!;
            const mode = viewMode[prod.slug] ?? 'katori';
            const milledDays = daysSince(prod.latestMillingDate);
            const milledDateShort = formatShortDate(prod.latestMillingDate, locale);
            const batchCode = prod.latestBatchCode ?? meta.fallbackBatchCode;
            const marketAvg = prod.marketAvgPerKgInr ?? meta.marketAvgPerKgInr;
            const aboveMarket = prod.pricePerKgInr > marketAvg;
            const waProductHref = whatsappUrl(
              t(
                `Namaste, I want to ask about ${meta.nameEn} (${prod.packSizeLabel}, batch ${batchCode})`,
                `नमस्ते, मुझे ${meta.nameHi} (${prod.packSizeLabel}, बैच ${batchCode}) के बारे में पूछना है`,
              ),
            );

            return (
              <article key={prod.slug} className="card-lift flex flex-col justify-between overflow-hidden rounded-2xl border border-ink-200 bg-white">
                <div>
                  {/* Visual frame + Pack / Katori toggle */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-paper-100">
                    {mode === 'katori' ? (
                      <Image
                        src={meta.katoriImage}
                        alt={t(
                          `${meta.nameEn} in a steel katori or field setting`,
                          `स्टील की कटोरी या खेत में ${meta.nameHi}`,
                        )}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="relative flex h-full w-full items-center justify-center bg-[#F4EFE4] p-2.5">
                        <button
                          type="button"
                          onClick={() => setZoomedSlug(prod.slug)}
                          aria-label={t(`Inspect ${meta.nameEn} pack front`, `${meta.nameHi} का पैकेट बड़ा देखें`)}
                          className="group relative h-full aspect-[2/3] overflow-hidden rounded-[3px] shadow-[0_12px_26px_-10px_rgba(20,29,59,0.42)] transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-haldi-500"
                        >
                          <PackFront
                            slug={meta.slug}
                            nameEn={meta.nameEn}
                            nameHi={meta.nameHi}
                            packSizeLabel={prod.packSizeLabel}
                            packSizeKg={prod.packSizeKg}
                            sourcingDistrict={prod.sourcingDistrict ?? meta.sourcingDistrict}
                            milledDayMonth={milledDateShort}
                            milledYear={formatYear(prod.latestMillingDate)}
                            mrpInr={prod.mrpInr}
                            pricePerKgInr={prod.pricePerKgInr}
                            sellingPriceInr={prod.sellingPriceInr}
                            showGiBadge={GI_AUTHORISED && meta.giOnly}
                            locale={locale}
                          />
                        </button>
                        <span className="pointer-events-none absolute top-2.5 left-3 rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-medium text-ink-600 shadow-xs">
                          {t('Tap pack to zoom', 'ज़ूम करें')}
                        </span>
                      </div>
                    )}

                    {/* Toggle pills */}
                    <div className="absolute right-3 bottom-3 inline-flex rounded-lg border border-ink-200 bg-white/95 p-0.5 text-xs font-medium shadow-sm">
                      <button
                        type="button"
                        onClick={() => setViewMode((v) => ({ ...v, [prod.slug]: 'katori' }))}
                        aria-pressed={mode === 'katori'}
                        className={`rounded-md px-2.5 py-1 ${
                          mode === 'katori' ? 'bg-neel-900 text-white' : 'text-ink-700 hover:text-neel-900'
                        }`}
                      >
                        {t('Grain view', 'अनाज देखें')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode((v) => ({ ...v, [prod.slug]: 'pack' }))}
                        aria-pressed={mode === 'pack'}
                        className={`rounded-md px-2.5 py-1 ${
                          mode === 'pack' ? 'bg-neel-900 text-white' : 'text-ink-700 hover:text-neel-900'
                        }`}
                      >
                        {t('Pack front', 'पैकेट आगे')}
                      </button>
                    </div>
                  </div>

                  {/* Card body */}
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p lang="hi" className="font-display text-2xl leading-tight text-neel-900">
                          {meta.nameHi}
                        </p>
                        <h3 className="text-lg font-semibold text-ink-900">
                          {meta.nameEn}{' '}
                          <span className="text-sm font-normal text-ink-500">· {prod.packSizeLabel}</span>
                        </h3>
                      </div>
                      {GI_AUTHORISED && meta.giOnly && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-haldi-100 px-2.5 py-1 text-[11px] font-semibold text-haldi-700">
                          <IconShieldCheck className="size-3.5" />
                          <span>GI</span>
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 text-sm text-ink-600">{locale === 'hi' ? meta.useHi : meta.useEn}</p>

                    {/* Price row */}
                    <div className="mt-4 flex items-baseline justify-between border-y border-ink-100 py-3">
                      <div className="flex items-baseline gap-2">
                        <span className="font-display text-3xl text-neel-900 tabular-nums">₹{prod.sellingPriceInr}</span>
                        <span className="text-xs text-ink-500 line-through tabular-nums">MRP ₹{prod.mrpInr}</span>
                      </div>
                      <span className="text-sm font-medium text-ink-700 tabular-nums">₹{prod.pricePerKgInr}/kg</span>
                    </div>

                    {/* Dated market comparison */}
                    <div className="mt-3 text-xs leading-relaxed text-ink-600">
                      <p>
                        {locale === 'hi' ? meta.marketComparedAgainstHi : meta.marketComparedAgainstEn}:{' '}
                        <strong className="font-semibold text-ink-900 tabular-nums">₹{marketAvg}/kg</strong>{' '}
                        <span className="tabular-nums">({t('checked', 'जांचा गया')} {formatShortDate(meta.marketCheckedOn, locale)} 2026)</span>.{' '}
                        <button
                          type="button"
                          onClick={() => setCompareOpen(true)}
                          className="font-medium text-neel-900 underline underline-offset-2"
                        >
                          {t('How we compare', 'तुलना कैसे करते हैं')}
                        </button>
                      </p>
                      <p className={`mt-1 ${aboveMarket ? 'text-ink-700' : 'text-dhaan-700'}`}>
                        {locale === 'hi' ? meta.priceWhyNoteHi : meta.priceWhyNoteEn}
                      </p>
                    </div>

                    {/* Batch + Milling date + Lab report */}
                    <div className="mt-4 rounded-xl border border-ink-200 bg-paper-50 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-neel-900 tabular-nums">
                          {t(`Milled ${milledDays} days ago (${milledDateShort})`, `${milledDays} दिन पहले पिसा (${milledDateShort})`)}
                        </span>
                        <span className="text-ink-600 tabular-nums">{prod.sourcingDistrict ?? meta.sourcingDistrict}</span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-ink-500 tabular-nums">Batch {batchCode}</span>
                        <Link
                          href={`/tests/${encodeURIComponent(batchCode)}`}
                          className="inline-flex items-center gap-1 font-semibold text-neel-900 underline underline-offset-4"
                        >
                          <IconFlask className="size-3.5" />
                          <span>{t('See this batch’s lab report', 'लैब रिपोर्ट देखें')}</span>
                        </Link>
                      </div>
                    </div>

                    {/* Optional "Where your ₹100 goes" split */}
                    {meta.rupeeSplit && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => setSplitOpen((s) => ({ ...s, [prod.slug]: !s[prod.slug] }))}
                          aria-expanded={Boolean(splitOpen[prod.slug])}
                          className="text-xs font-medium text-neel-800 underline underline-offset-4"
                        >
                          {splitOpen[prod.slug]
                            ? t('Hide ₹100 breakdown', '₹100 का हिसाब छुपाएं')
                            : t('Where your ₹100 goes', 'आपके ₹100 कहाँ जाते हैं')}
                        </button>
                        {splitOpen[prod.slug] && (
                          <div className="mt-2 space-y-1.5 rounded-lg border border-ink-100 bg-paper-50 p-3 text-[11px]">
                            <div className="flex h-2.5 w-full overflow-hidden rounded-full">
                              <div className="bg-dhaan-600" style={{ width: `${meta.rupeeSplit.farmer}%` }} />
                              <div className="bg-haldi-500" style={{ width: `${meta.rupeeSplit.milling}%` }} />
                              <div className="bg-neel-700" style={{ width: `${meta.rupeeSplit.packing}%` }} />
                              <div className="bg-neel-300" style={{ width: `${meta.rupeeSplit.delivery}%` }} />
                              <div className="bg-ink-300" style={{ width: `${meta.rupeeSplit.margin}%` }} />
                            </div>
                            <p className="text-ink-700 tabular-nums">
                              {t(
                                `Farmer ₹${meta.rupeeSplit.farmer} · Milling ₹${meta.rupeeSplit.milling} · Packing ₹${meta.rupeeSplit.packing} · Delivery ₹${meta.rupeeSplit.delivery} · Agahani ₹${meta.rupeeSplit.margin}`,
                                `किसान ₹${meta.rupeeSplit.farmer} · पिसाई ₹${meta.rupeeSplit.milling} · पैकिंग ₹${meta.rupeeSplit.packing} · डिलीवरी ₹${meta.rupeeSplit.delivery} · अगहनी ₹${meta.rupeeSplit.margin}`,
                              )}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card actions */}
                <div className="grid grid-cols-[1fr_auto] gap-2 border-t border-ink-100 px-5 py-4">
                  <button
                    type="button"
                    onClick={() => openLeadPopup({ prefillProduct: meta.slug, initialStep: 1, source: 'PRODUCT_CARD' })}
                    className="btn-press inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-haldi-500 px-4 text-sm font-semibold text-neel-950 hover:bg-haldi-400"
                  >
                    <span>{t('Get it delivered', 'मँगवाएं')}</span>
                    <IconArrowRight className="size-4" />
                  </button>
                  <a
                    href={waProductHref}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t(`Ask on WhatsApp about ${meta.nameEn}`, `${meta.nameHi} के बारे में व्हाट्सऐप पर पूछें`)}
                    className="btn-press inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-ink-300 px-3.5 text-sm font-medium text-neel-900 hover:border-neel-800 hover:bg-paper-50"
                  >
                    <IconWhatsApp className="size-4 text-dhaan-600" />
                    <span>{t('Ask', 'पूछें')}</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Full-size Pack Front inspection modal */}
      {zoomedSlug && (() => {
        const zoomedProd = products.find((p) => p.slug === zoomedSlug);
        const zoomedMeta = PRODUCT_CATALOG.find((m) => m.slug === zoomedSlug);
        if (!zoomedProd || !zoomedMeta) return null;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-neel-950/75 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setZoomedSlug(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="pack-zoom-title"
              className="relative w-full max-w-md rounded-2xl bg-[#F4EFE4] p-5 shadow-2xl"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 id="pack-zoom-title" className="font-display text-xl text-neel-900">
                  {locale === 'hi' ? zoomedMeta.nameHi : zoomedMeta.nameEn} · {zoomedProd.packSizeLabel}
                </h3>
                <button
                  type="button"
                  onClick={() => setZoomedSlug(null)}
                  aria-label={t('Close pack preview', 'पैकेट झलक बंद करें')}
                  className="inline-flex size-9 items-center justify-center rounded-lg bg-white/80 text-ink-700 hover:bg-white"
                >
                  <IconClose className="size-5" />
                </button>
              </div>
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
            </div>
          </div>
        );
      })()}

      {/* Price comparison methodology modal */}
      {compareOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neel-950/65 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCompareOpen(false);
          }}
        >
          <div role="dialog" aria-modal="true" aria-labelledby="compare-method-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="compare-method-title" className="font-display text-2xl text-neel-900">
                {t('How we compare market prices', 'हम बाज़ार के दामों की तुलना कैसे करते हैं')}
              </h3>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label={t('Close comparison method', 'बंद करें')}
                className="inline-flex size-9 items-center justify-center rounded-lg text-ink-600 hover:bg-paper-100"
              >
                <IconClose className="size-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-700">
              <p>
                {t(
                  'We compare like with like: the same grain or pulse, the same pack weight, packed and branded (not loose mandi grain).',
                  'हम एक जैसे उत्पाद की तुलना करते हैं: एक ही अनाज/दाल, समान पैक वज़न, और पैक्ड-ब्रांडेड उत्पाद (खुला अनाज नहीं)।',
                )}
              </p>
              <p>
                {t(
                  'On the 20th of each month, our Jamshedpur team records shelf prices from 3 comparable branded packs in Kadma & Bistupur stores, keeps a dated photo/bill of each check, and publishes the arithmetic mean per kg.',
                  'हर महीने की 20 तारीख को हमारी जमशेदपुर टीम कदमा और बिष्टुपुर की दुकानों से 3 समान ब्रांडेड पैक के दाम नोट करती है और प्रति किग्रा औसत प्रकाशित करती है।',
                )}
              </p>
              <p>
                {t(
                  'Where Agahani costs more than the market average, we say so openly and state why (single-origin small batches, date-stamped, and NABL-tested).',
                  'जहाँ अगहनी का दाम बाज़ार औसत से अधिक है, वहाँ हम साफ लिखते हैं कि क्यों अधिक है (छोटी खेप, पिसाई की तारीख और लैब जांच)।',
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
