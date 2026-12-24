'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import type { PublicProductSlug, PublicReview } from '@agahani/shared';
import { useSiteActions } from '@/core/api/site-provider';
import { type BiText, useLocale } from '@/core/i18n/locale-provider';
import { NUTRITION_ROWS } from '@/features/packaging/PackBack';
import { type PackCallout, PACK_CALLOUTS } from '@/features/packaging/packaging.data';
import { PACK_THEMES } from '@/features/packaging/pouch-frame';
import { IconStar } from '@/shared/components/Icons';
import { MithilaBand } from '@/shared/components/MithilaBand';
import { GI_AUTHORISED } from '@/core/config/site';
import { useFilm } from './film-context';
import { COPY, type CopyKey } from './film-copy';
import type { FilmFarmer, FilmLabCard, FilmLabRow, FilmProduct } from './film-data';
import { RAIL } from './scrollFilm.config';

/* The words and cards of the film. Each part works over the canvas and in the stacked version. */

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  hi: ['जन॰', 'फ़र॰', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल॰', 'अग॰', 'सित॰', 'अक्टू॰', 'नव॰', 'दिस॰'],
};
const DAYS_HI: Record<string, string> = {
  Monday: 'सोम',
  Tuesday: 'मंगल',
  Wednesday: 'बुध',
  Thursday: 'गुरु',
  Friday: 'शुक्र',
  Saturday: 'शनि',
  Sunday: 'रवि',
};
const PLACES_HI: Record<string, string> = { Kadma: 'कदमा', Sonari: 'सोनारी', Bistupur: 'बिष्टुपुर' };
/** Lab results that are words, not numbers. */
const RESULTS_HI: [RegExp, string][] = [
  [/^Absent \/ g$/, 'नहीं मिला'],
  [/^Absent$/, 'नहीं मिला'],
  [/^Not detected$/, 'नहीं मिला'],
  [/^Below LOQ$/, 'माप सीमा से नीचे'],
];

/** Shared text helpers: `c` reads fixed copy, `b` reads a value that already has both languages. */
export function useFilmText() {
  const { locale, t } = useLocale();
  return {
    locale,
    t,
    c: (k: CopyKey) => t(COPY[k].en, COPY[k].hi),
    b: (v: BiText) => (locale === 'hi' ? v.hi : v.en),
    date: (iso: string) => {
      const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
      return `${d} ${MONTHS[locale][(m ?? 1) - 1]} ${y}`;
    },
    result: (r: string) =>
      locale === 'hi' ? (RESULTS_HI.find(([re]) => re.test(r))?.[1] ?? r) : r,
    limit: (r: string) => (locale === 'hi' && /^Absent/.test(r) ? 'नहीं होना चाहिए' : r),
  };
}

export function Card({
  children,
  sample = false,
  note,
  className = '',
}: {
  children: ReactNode;
  sample?: boolean;
  note?: string;
  className?: string;
}) {
  const { data } = useFilm();
  const { c } = useFilmText();
  const tag = note ?? (sample && data.preview ? c('sample') : null);
  return (
    <div
      className={`relative rounded-lg border border-haldi-500/60 bg-paper-50 p-5 text-base leading-snug text-ink-900 shadow-lg shadow-neel-950/25 film-c:p-4 film-s:p-3 ${className}`}
    >
      {tag && (
        <span className="absolute -top-2.5 right-3 rounded bg-ink-700 px-1.5 text-xs leading-5 text-white">
          {tag}
        </span>
      )}
      {children}
    </div>
  );
}

const Title = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <p className={`font-display text-2xl leading-tight text-neel-900 film-s:text-xl ${className}`}>
    {children}
  </p>
);

/* ---------- 1 Fields, 2 Collect ---------- */

export function PersonCard({ farmer }: { farmer: FilmFarmer }) {
  const { b } = useFilmText();
  return (
    <Card sample={farmer.sample}>
      <Title className="text-3xl film-c:text-2xl film-s:text-xl">{b(farmer.name)}</Title>
      <p className="mt-1">{b(farmer.place)}</p>
      <p className="text-ink-700">
        {b(farmer.crop)} · {farmer.fpo}
      </p>
      {farmer.fact && <p className="mt-1 text-ink-700">{b(farmer.fact)}</p>}
      <p className="mt-2 inline-block rounded bg-neel-900 px-2 py-0.5 text-white">
        {b(farmer.districtChip)}
      </p>
    </Card>
  );
}

export function Counters() {
  const { data } = useFilm();
  const { c } = useFilmText();
  const n = data.network;
  if (!n) return null;
  const items: [number, string][] = [
    [n.districts, c('districts')],
    [n.farmers, c('farmers')],
    [n.villages, c('villages')],
  ];
  return (
    <Card sample={n.sample} className="film-c:px-2">
      <dl className="grid grid-cols-3 divide-x divide-ink-200 text-center">
        {items.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse px-4 film-c:px-2">
            <dt className="text-ink-700">{label}</dt>
            <dd className="font-display text-4xl text-neel-900 tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function WeighTicker() {
  const { c } = useFilmText();
  return (
    <Card>
      <Title>{c('tickerTitle')}</Title>
      <ol className="mt-2 space-y-1.5 film-s:mt-1 film-s:space-y-1">
        {(['ticker1', 'ticker2', 'ticker3'] as const).map((k, i) => (
          <li key={k} className="flex gap-2">
            <span aria-hidden="true" className="w-4 shrink-0 text-sindoor-600">
              {i === 0 ? '' : '→'}
            </span>
            <span>{c(k)}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function FarmerShare() {
  const { data } = useFilm();
  const { c } = useFilmText();
  if (!data.share) return null;
  const { min, max } = data.share;
  return (
    <Card>
      <p>
        <span className="font-display text-4xl text-neel-900 tabular-nums film-c:text-3xl">
          ₹{min}–₹{max}
        </span>{' '}
        {c('share')}
      </p>
      <div aria-hidden="true" className="mt-3 flex h-3 overflow-hidden rounded-sm bg-ink-200">
        <div className="bg-haldi-500" style={{ width: `${min}%` }} />
        <div className="bg-haldi-200" style={{ width: `${max - min}%` }} />
      </div>
    </Card>
  );
}

/* ---------- 3 Mill ---------- */

export function IntakeCard() {
  const { c } = useFilmText();
  return (
    <Card>
      <Title>{c('intakeTitle')}</Title>
      <p className="mt-1">{c('intake')}</p>
    </Card>
  );
}

export function SieveCard() {
  const { data } = useFilm();
  const { c, result } = useFilmText();
  if (!data.sieve) return null;
  return (
    <Card sample={data.sieve.sample}>
      <Title>{c('sieveTitle')}</Title>
      <p className="mt-1">
        {c('foreignMatter')} {data.sieve.foreignMatter}
        {data.sieve.khesari && (
          <>
            {' '}
            · {c('khesari')}: {result(data.sieve.khesari).toLowerCase()}
          </>
        )}
      </p>
    </Card>
  );
}

export const PROCESS_COUNT = 5;

/** One chip per machine. `active` lights the machine on screen; -1 shows all of them equally. */
export function ProcessChips({ active }: { active: number }) {
  const { data } = useFilm();
  const { c, t } = useFilmText();
  const rice = data.broken
    ? t(
        `Broken grains ${data.broken.result} (limit ${data.broken.limit.replace('≤', '')})`,
        `टूटे दाने ${data.broken.result} (सीमा ${data.broken.limit.replace('≤', '')})`,
      )
    : null;
  const chips: [string, string | null][] = [
    [c('chipRice'), rice],
    [c('chipDal'), c('dalSpec')],
    [c('chipBesan'), c('besanSpec')],
    [c('chipSattu'), c('sattuSpec')],
    [c('chipMakhana'), c('makhanaSpec')],
  ];
  return (
    <Card
      sample={!!data.broken?.sample && active <= 0}
      className="film-c:min-h-[104px] film-s:min-h-0"
    >
      <ol className="space-y-2.5">
        {chips.map(([name, spec], i) => (
          <li
            key={name}
            className={`border-l-4 pl-3 ${
              active === -1 || i === active
                ? 'border-haldi-500'
                : 'border-ink-200 text-ink-500 film-c:hidden'
            }`}
          >
            <span className="block font-semibold">{name}</span>
            {spec && <span className="block">{spec}</span>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function ProductFacts({
  product,
  tight = false,
}: {
  product: FilmProduct;
  tight?: boolean;
}) {
  const { c, b, date } = useFilmText();
  const { locale } = useLocale();
  const other = locale === 'hi' ? product.name.en : product.name.hi;
  return (
    <div className={tight ? 'text-[13px] leading-[1.35]' : 'text-base leading-snug'}>
      <p
        className={`font-display leading-tight text-neel-900 ${tight ? 'text-[17px]' : 'text-xl'}`}
      >
        {b(product.name)}
      </p>
      <p lang={locale === 'hi' ? 'en' : 'hi'} className="text-ink-700">
        {other}
      </p>
      <p className="mt-1 text-ink-700 film-s:mt-0">
        {b(product.district)}
        {product.fpo && ` · ${product.fpo}`}
      </p>
      <p className="mt-1 film-s:mt-0">
        <span className={`font-semibold ${tight ? 'text-[17px]' : 'text-xl'}`}>
          ₹{product.price}
        </span>{' '}
        <span className="whitespace-nowrap text-ink-700">{product.pack}</span>
      </p>
      <p className="text-ink-700">
        MRP ₹{product.mrp} {c('mrpNote')}
      </p>
      <p className="mt-1 film-s:mt-0">
        {product.milledOn
          ? `${product.slug === 'makhana' ? c('popped') : c('milled')} ${date(product.milledOn)}`
          : c('dateOnPack')}
      </p>
      <p className="text-ink-700">
        {product.stars ? (
          <span className="inline-flex items-center gap-1">
            <IconStar className="size-3.5 text-haldi-500" aria-hidden="true" />
            {product.stars.average} ({product.stars.count})
          </span>
        ) : (
          c('newReviews')
        )}
      </p>
    </div>
  );
}

/* ---------- 4 Lab ---------- */

function LabRow({ row }: { row: FilmLabRow }) {
  const { b, c, result, limit } = useFilmText();
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="min-w-0 truncate text-ink-700">{b(row.name)}</dt>
      <dd className="shrink-0 text-right font-semibold tabular-nums">
        {result(row.result)}{' '}
        <span className="font-normal text-ink-600 film-c:hidden">
          {c('limit')} {limit(row.limit)}
        </span>
        <span className="hidden font-normal text-ink-600 film-c:inline">
          {/^≤/.test(row.limit) ? row.limit : ''}
        </span>
      </dd>
    </div>
  );
}

export function LabCard({ card }: { card: FilmLabCard }) {
  const { b, c } = useFilmText();
  return (
    <Card sample={card.sample}>
      <div className="flex items-baseline justify-between gap-3">
        <Title className="film-c:text-xl">{b(card.name)}</Title>
        <span className="shrink-0 text-ink-700 tabular-nums">{card.batch}</span>
      </div>
      <dl className="mt-1.5 space-y-0.5 film-s:mt-0.5 film-s:space-y-0">
        {card.rows.map((r) => (
          <LabRow key={r.name.en} row={r} />
        ))}
      </dl>
      <Link
        href={`/tests/${encodeURIComponent(card.batch)}`}
        className="mt-1.5 inline-flex min-h-6 items-center film-s:mt-0.5 font-semibold text-neel-800 underline underline-offset-4"
      >
        {c('seeReport')}
      </Link>
      <span className="mt-1 block text-sm text-ink-600 film-c:hidden">{card.reportNumber}</span>
    </Card>
  );
}

/** `second` lights the re-test line once the green tube is back in the rack. */
export function HeldBackCard({ second }: { second: boolean }) {
  const { data } = useFilm();
  const { c, b, t } = useFilmText();
  const h = data.held;
  if (!h) return null;
  const target = h.row.limit.replace('≤', '');
  return (
    <Card sample={h.sample} className="border-sindoor-600">
      <p className="text-lg font-bold text-sindoor-700 uppercase">{c('heldTitle')}</p>
      <p className="mt-1">
        {c('heldEarlier')}, {h.batch}.{' '}
        {t(
          `${b(h.row.name)} ${h.row.result} against a ${target} target.`,
          `${b(h.row.name)} ${h.row.result}, जबकि सीमा ${target} है।`,
        )}
      </p>
      {h.retest && (
        <p
          className={`mt-2 border-l-4 pl-3 ${second ? 'border-dhaan-600' : 'border-ink-200 text-ink-600'}`}
        >
          {c('retested')} {h.retest.batch}: {h.retest.result},{' '}
          <span className={second ? 'font-bold text-dhaan-700' : ''}>{c('pass')}</span>
        </p>
      )}
    </Card>
  );
}

const NUTRIENTS: { row: string; en: string; hi: string; unit: string }[] = [
  { row: 'Energy (kcal)', en: 'Energy', hi: 'ऊर्जा', unit: 'kcal' },
  { row: 'Protein (g)', en: 'Protein', hi: 'प्रोटीन', unit: 'g' },
  { row: 'Dietary fibre (g)', en: 'Dietary fibre', hi: 'फ़ाइबर', unit: 'g' },
  { row: 'Added sugars (g)', en: 'Added sugars', hi: 'मिलाई गई शक्कर', unit: 'g' },
];

/** Read from the pack's own nutrition panel, the only place on the site that has these numbers. */
export function NutritionCard() {
  const { c, t } = useFilmText();
  return (
    <Card>
      <Title>{c('nutritionTitle')}</Title>
      <dl className="mt-2 grid grid-cols-2 gap-x-5 gap-y-1">
        {NUTRIENTS.map((n) => {
          const value = NUTRITION_ROWS.find((r) => r[0] === n.row)?.[1];
          if (value === undefined) return null;
          return (
            <div key={n.row} className="flex justify-between gap-2">
              <dt className="text-ink-700">{t(n.en, n.hi)}</dt>
              <dd className="font-semibold whitespace-nowrap tabular-nums">
                {Number(value)} {n.unit}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-2 text-sm text-ink-600">{c('nutritionSource')}</p>
    </Card>
  );
}

/* ---------- 6 Pouch ---------- */

export const FRONT_PINS = PACK_CALLOUTS.filter(
  (p) => p.side === 'front' && (GI_AUTHORISED || p.num !== 15),
);
export const BACK_PINS = PACK_CALLOUTS.filter((p) => p.side === 'back');

/** The site's Hindi note for pin 1 promises freshness, which the film's copy rules do not allow. */
const NOTE_HI: Record<number, string> = {
  1: 'जिस दिन यह बैच कूटा, पीसा या तैयार किया गया; सुनहरी-लाल मुहर में सबसे बड़ा छपा, ताकि पैकेट की उम्र कभी छिपी न रहे।',
};

export function PinNote({
  pin,
  active,
  note = true,
}: {
  pin: PackCallout;
  active: boolean;
  note?: boolean;
}) {
  const { t } = useLocale();
  return (
    <div className="flex gap-3 film-s:gap-2">
      <span
        aria-hidden="true"
        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          active ? 'bg-sindoor-600 text-white' : 'bg-haldi-400 text-neel-950'
        }`}
      >
        {pin.num}
      </span>
      <div className="min-w-0">
        <p className="font-semibold">{t(pin.titleEn, pin.titleHi)}</p>
        {note && <p className="opacity-85">{t(pin.noteEn, NOTE_HI[pin.num] ?? pin.noteHi)}</p>}
      </div>
    </div>
  );
}

export function PeopleBehind() {
  const { c } = useFilmText();
  return (
    <div className="rounded-lg border-2 border-haldi-500 bg-[#FBF6EA] p-4 text-ink-900">
      <p className="font-display text-xl text-dhaan-700">{c('peopleTitle')}</p>
      <ul className="mt-1.5 space-y-1">
        <li>{c('people1')}</li>
        <li>{c('people2')}</li>
        <li>{c('people3')}</li>
      </ul>
    </div>
  );
}

export function ColourChip({ slug }: { slug: PublicProductSlug }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-3 shrink-0 rounded-sm border border-white/60"
      style={{ backgroundColor: PACK_THEMES[slug].bg }}
    />
  );
}

/* ---------- 7 Door ---------- */

export function StoreChip() {
  const { data } = useFilm();
  const { c, t } = useFilmText();
  if (!data.store) return null;
  return (
    <Card sample={data.store.sample}>
      <Title>{t(data.store.name, data.store.name.replace('Agahani Kadma', 'अगहनी कदमा'))}</Title>
      <p className="mt-1">
        {t(data.store.address, data.store.address.replace('Kadma Market Road', 'कदमा मार्केट रोड'))}
      </p>
      <p>{c('hours')}</p>
    </Card>
  );
}

export function DeliveryChip() {
  const { data } = useFilm();
  const { c, t } = useFilmText();
  const d = data.delivery;
  if (!d) return null;
  const and = t(' and ', ' और ');
  const days = d.days.map((x) => t(x.slice(0, 3), DAYS_HI[x] ?? x)).join(and);
  const places = d.localities.map((x) => t(x, PLACES_HI[x] ?? x)).join(and);
  return (
    <Card sample={d.sample}>
      <Title>{t(`Delivery ${days}`, `डिलीवरी ${days}`)}</Title>
      <p className="mt-1">{t(`In ${places}`, `${places} में`)}</p>
      <p>
        {c('minOrder')} ₹{d.minimum} · {d.fee > 0 ? `${c('fee')} ₹${d.fee}` : c('noFee')}
      </p>
      <p>{c('cutoff')}</p>
    </Card>
  );
}

export function DeliveredCard() {
  const { c, t } = useFilmText();
  return (
    <Card>
      <p className="text-ink-700">{c('orderLine')}</p>
      <Title className="text-3xl film-s:text-2xl">{c('delivered')}</Title>
      <ol className="mt-3 grid grid-cols-6 gap-1">
        {RAIL.map((r) => (
          <li key={r.id} className="flex flex-col items-center gap-1 text-center">
            <span
              aria-hidden="true"
              className="size-4 rounded-full bg-haldi-500 ring-4 ring-haldi-200"
            />
            <span className="text-xs leading-tight film-c:sr-only">{t(r.en, r.hi)}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* ---------- 8 End slate ---------- */

function Surya() {
  return (
    <svg
      viewBox="-50 -50 100 100"
      aria-hidden="true"
      className="mx-auto size-20 shrink-0 film-c:size-11 film-s:hidden"
    >
      {Array.from({ length: 16 }, (_, i) => (
        <path
          key={i}
          d="M-5 -26 L0 -46 L5 -26 Z"
          transform={`rotate(${i * 22.5})`}
          fill={i % 2 ? '#E0A21B' : '#C2321E'}
          stroke="#141D3B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      ))}
      <circle r="25" fill="#F4D98A" stroke="#141D3B" strokeWidth="2.5" />
      <circle r="21" fill="#E9B53E" stroke="#141D3B" strokeWidth="1.2" />
      <g fill="none" stroke="#141D3B" strokeWidth="1.8" strokeLinecap="round">
        <path d="M-13 -5 Q-8 -9 -3 -5 Q-8 -2 -13 -5 M3 -5 Q8 -9 13 -5 Q8 -2 3 -5 M0 -3 L-1.5 4 L1.5 4" />
        <path d="M-6 10 Q0 13 6 10" stroke="#9C2716" strokeWidth="2.4" />
      </g>
      <circle cx="-8" cy="-5" r="1.5" fill="#141D3B" />
      <circle cx="8" cy="-5" r="1.5" fill="#141D3B" />
    </svg>
  );
}

function ReviewCard({ review }: { review: PublicReview }) {
  const { t, c } = useFilmText();
  return (
    <li className="w-[78vw] max-w-[300px] film-s:w-[calc(100%-24px)] shrink-0 snap-start rounded-lg border border-ink-200 bg-white p-4 text-left text-base leading-snug film-c:p-3 sm:w-auto sm:max-w-none film-s:max-w-none">
      <p className="flex items-center justify-between gap-2">
        <span className="font-semibold">
          {review.customerName}, {t(review.locality, PLACES_HI[review.locality] ?? review.locality)}
        </span>
        <span
          className="flex shrink-0"
          role="img"
          aria-label={t(`${review.rating} out of 5`, `5 में से ${review.rating}`)}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <IconStar key={n} filled={n <= review.rating} className="size-4 text-haldi-500" />
          ))}
        </span>
      </p>
      <p className="mt-1 line-clamp-3 text-ink-700 film-c:line-clamp-2">
        {t(review.body, review.bodyHi || review.body)}
      </p>
      {review.replyText && (
        <p className="mt-1.5 line-clamp-3 border-l-2 film-c:line-clamp-2 border-haldi-500 pl-2 text-ink-700">
          <span className="font-semibold">
            {c('replyFrom')} {review.replyBy}
          </span>{' '}
          {review.replyText}
        </p>
      )}
    </li>
  );
}

export function EndSlate() {
  const { data } = useFilm();
  const { c } = useFilmText();
  const { openLeadPopup } = useSiteActions();
  return (
    <div className="flex h-full flex-col bg-paper-50 text-center text-ink-900">
      <MithilaBand />
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-5 px-4 py-4 film-c:gap-2 film-c:py-1.5 film-s:py-0 film-s:grid film-s:grid-cols-[minmax(0,1fr)_minmax(0,36%)] film-s:content-center film-s:items-center film-s:gap-x-5">
        <div className="contents film-s:only:col-span-2 film-s:flex film-s:flex-col film-s:gap-1.5">
          <Surya />
          <p className="font-display text-5xl leading-none text-neel-900 film-c:text-[1.75rem] film-s:hidden">
            <span lang="hi">अगहनी</span>
            <span aria-hidden="true" className="mx-3 text-haldi-500">
              |
            </span>
            Agahani
          </p>
          <p className="mx-auto max-w-2xl font-display text-2xl leading-snug text-balance film-c:text-lg film-c:leading-tight">
            {c('endLine')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 film-c:gap-1.5">
            <button
              type="button"
              onClick={() => openLeadPopup({ initialStep: 1, source: 'POPUP' })}
              className="btn-press min-h-12 rounded-lg bg-neel-900 px-6 film-c:min-h-11 film-s:min-h-10 film-s:px-4 text-base font-semibold text-white hover:bg-neel-800"
            >
              {c('joinGroup')}
            </button>
            <button
              type="button"
              onClick={() => openLeadPopup({ initialStep: 1, source: 'POPUP' })}
              className="btn-press min-h-12 rounded-lg border-2 border-neel-900 px-6 text-base font-semibold text-neel-900 film-c:min-h-11 film-s:min-h-10 film-s:px-4"
            >
              {c('checkPin')}
            </button>
          </div>
          <Link href="/tests" className="text-base text-neel-800 underline underline-offset-4">
            {c('seeBatch')}
          </Link>
        </div>
        {data.reviews && (
          <div className="relative mx-auto w-full max-w-5xl pt-2.5">
            {data.reviews.sample && data.preview && (
              <span className="absolute top-0 left-3 z-10 rounded bg-ink-700 px-1.5 text-xs leading-5 text-white">
                {c('sample')}
              </span>
            )}
            <ul className="no-scrollbar flex snap-x items-start gap-3 overflow-x-auto sm:grid sm:grid-cols-3 sm:items-stretch film-s:flex film-s:items-start">
              {data.reviews.items.map((r) => (
                <ReviewCard key={r.id} review={r} />
              ))}
            </ul>
          </div>
        )}
      </div>
      <MithilaBand />
    </div>
  );
}
