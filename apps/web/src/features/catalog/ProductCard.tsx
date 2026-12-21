'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { PublicProductItem } from '@agahani/shared';
import { GI_AUTHORISED, whatsappUrl } from '@/core/config/site';
import { useLocale } from '@/core/i18n/locale-provider';
import { useSiteActions } from '@/core/api/site-provider';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import { PackFront } from '@/features/packaging/PackFront';
import {
  IconArrowRight,
  IconFlask,
  IconShieldCheck,
  IconWhatsApp,
} from '@/shared/components/Icons';

export function formatShortDate(isoDate: string | null, locale: 'en' | 'hi'): string {
  if (!isoDate) return '21 Nov';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatYear(isoDate: string | null): string {
  if (!isoDate) return '2026';
  const d = new Date(isoDate);
  return Number.isNaN(d.getTime()) ? '2026' : String(d.getFullYear());
}

function daysSince(isoDate: string | null): number {
  if (!isoDate) return 4;
  const diff = Math.floor((Date.now() - new Date(isoDate).getTime()) / 86_400_000);
  return Number.isFinite(diff) && diff >= 0 ? diff : 4;
}

interface ProductCardProps {
  prod: PublicProductItem;
  mode: 'katori' | 'pack';
  splitExpanded: boolean;
  onChangeMode: (next: 'katori' | 'pack') => void;
  onToggleSplit: () => void;
  onZoomPack: () => void;
  onOpenCompare: () => void;
}

export function ProductCard({
  prod,
  mode,
  splitExpanded,
  onChangeMode,
  onToggleSplit,
  onZoomPack,
  onOpenCompare,
}: ProductCardProps) {
  const { locale, t } = useLocale();
  const { openLeadPopup } = useSiteActions();

  const meta = PRODUCT_CATALOG.find((m) => m.slug === prod.slug)!;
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
    <article className="card-lift flex flex-col justify-between overflow-hidden rounded-2xl border border-ink-200 bg-white">
      <div>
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
                onClick={onZoomPack}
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

          <div className="absolute right-3 bottom-3 inline-flex rounded-lg border border-ink-200 bg-white/95 p-0.5 text-xs font-medium shadow-sm">
            <button
              type="button"
              onClick={() => onChangeMode('katori')}
              aria-pressed={mode === 'katori'}
              className={`rounded-md px-2.5 py-1 ${
                mode === 'katori' ? 'bg-neel-900 text-white' : 'text-ink-700 hover:text-neel-900'
              }`}
            >
              {t('Grain view', 'अनाज देखें')}
            </button>
            <button
              type="button"
              onClick={() => onChangeMode('pack')}
              aria-pressed={mode === 'pack'}
              className={`rounded-md px-2.5 py-1 ${
                mode === 'pack' ? 'bg-neel-900 text-white' : 'text-ink-700 hover:text-neel-900'
              }`}
            >
              {t('Pack front', 'पैकेट आगे')}
            </button>
          </div>
        </div>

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

          <div className="mt-4 flex items-baseline justify-between border-y border-ink-100 py-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl text-neel-900 tabular-nums">
                ₹{prod.sellingPriceInr}
              </span>
              <span className="text-xs text-ink-500 line-through tabular-nums">
                MRP ₹{prod.mrpInr}
              </span>
            </div>
            <span className="text-sm font-medium text-ink-700 tabular-nums">
              ₹{prod.pricePerKgInr}/kg
            </span>
          </div>

          <div className="mt-3 text-xs leading-relaxed text-ink-600">
            <p>
              {locale === 'hi' ? meta.marketComparedAgainstHi : meta.marketComparedAgainstEn}:{' '}
              <strong className="font-semibold text-ink-900 tabular-nums">₹{marketAvg}/kg</strong>{' '}
              <span className="tabular-nums">
                ({t('checked', 'जांचा गया')} {formatShortDate(meta.marketCheckedOn, locale)} 2026)
              </span>
              .{' '}
              <button
                type="button"
                onClick={onOpenCompare}
                className="font-medium text-neel-900 underline underline-offset-2"
              >
                {t('How we compare', 'तुलना कैसे करते हैं')}
              </button>
            </p>
            <p className={`mt-1 ${aboveMarket ? 'text-ink-700' : 'text-dhaan-700'}`}>
              {locale === 'hi' ? meta.priceWhyNoteHi : meta.priceWhyNoteEn}
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-ink-200 bg-paper-50 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-neel-900 tabular-nums">
                {t(
                  `Milled ${milledDays} days ago (${milledDateShort})`,
                  `${milledDays} दिन पहले पिसा (${milledDateShort})`,
                )}
              </span>
              <span className="text-ink-600 tabular-nums">
                {prod.sourcingDistrict ?? meta.sourcingDistrict}
              </span>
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

          {meta.rupeeSplit && (
            <div className="mt-3">
              <button
                type="button"
                onClick={onToggleSplit}
                aria-expanded={splitExpanded}
                className="text-xs font-medium text-neel-800 underline underline-offset-4"
              >
                {splitExpanded
                  ? t('Hide ₹100 breakdown', '₹100 का हिसाब छुपाएं')
                  : t('Where your ₹100 goes', 'आपके ₹100 कहाँ जाते हैं')}
              </button>
              {splitExpanded && (
                <div className="mt-2 space-y-1.5 rounded-lg border border-ink-100 bg-paper-50 p-3 text-[11px]">
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full">
                    <div className="bg-dhaan-600" style={{ width: `${meta.rupeeSplit.farmer}%` }} />
                    <div
                      className="bg-haldi-500"
                      style={{ width: `${meta.rupeeSplit.milling}%` }}
                    />
                    <div className="bg-neel-700" style={{ width: `${meta.rupeeSplit.packing}%` }} />
                    <div
                      className="bg-neel-300"
                      style={{ width: `${meta.rupeeSplit.delivery}%` }}
                    />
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

      <div className="grid grid-cols-[1fr_auto] gap-2 border-t border-ink-100 px-5 py-4">
        <button
          type="button"
          onClick={() =>
            openLeadPopup({ prefillProduct: meta.slug, initialStep: 1, source: 'PRODUCT_CARD' })
          }
          className="btn-press inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-haldi-500 px-4 text-sm font-semibold text-neel-950 hover:bg-haldi-400"
        >
          <span>{t('Get it delivered', 'मँगवाएं')}</span>
          <IconArrowRight className="size-4" />
        </button>
        <a
          href={waProductHref}
          target="_blank"
          rel="noreferrer"
          aria-label={t(
            `Ask on WhatsApp about ${meta.nameEn}`,
            `${meta.nameHi} के बारे में व्हाट्सऐप पर पूछें`,
          )}
          className="btn-press inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-ink-300 px-3.5 text-sm font-medium text-neel-900 hover:border-neel-800 hover:bg-paper-50"
        >
          <IconWhatsApp className="size-4 text-dhaan-600" />
          <span>{t('Ask', 'पूछें')}</span>
        </a>
      </div>
    </article>
  );
}
