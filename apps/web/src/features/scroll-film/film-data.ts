import {
  type PublicFarmerStory,
  type PublicLabReport,
  type PublicLabResultRow,
  type PublicNetwork,
  type PublicProductItem,
  type PublicProductSlug,
  type PublicReview,
  type PublicReviewSummary,
  type PublicStore,
  type ServiceabilityResult,
} from '@agahani/shared';
import { LOCAL_DELIVERY_ZONES, publicGet } from '@/core/api/public-api';
import type { BiText } from '@/core/i18n/locale-provider';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import {
  FALLBACK_FARMER_STORIES,
  FALLBACK_LAB_REPORTS,
  FALLBACK_NETWORK,
  FALLBACK_REVIEWS,
  FALLBACK_STORES,
} from '@/features/hero/fallbacks.data';
import { districtName } from './places';
import { MIN_REVIEWS_FOR_STARS } from './scrollFilm.config';

/**
 * Data for the film's overlays. Everything carries `sample`: true means it came from the site's
 * built-in examples because the API had nothing. The review page shows those with a label; the
 * published film gets null instead, and the overlay disappears.
 */
export interface FilmFarmer {
  key: 'ramnath' | 'sunita' | 'kavita';
  name: BiText;
  place: BiText;
  districtChip: BiText;
  crop: BiText;
  fpo: string;
  fact: BiText | null;
  sample: boolean;
}

export interface FilmProduct {
  slug: PublicProductSlug;
  name: BiText;
  district: BiText;
  fpo: string | null;
  pack: string;
  price: number;
  mrp: number;
  milledOn: string | null;
  stars: { average: number; count: number } | null;
  sample: boolean;
}

export interface FilmLabRow {
  name: BiText;
  result: string;
  limit: string;
}

export interface FilmLabCard {
  batch: string;
  slug: PublicProductSlug;
  name: BiText;
  reportNumber: string;
  rows: FilmLabRow[];
  sample: boolean;
}

export interface FilmHeldBack {
  batch: string;
  row: FilmLabRow;
  retest: { batch: string; result: string } | null;
  sample: boolean;
}

export interface FilmDelivery {
  localities: string[];
  days: string[];
  minimum: number;
  fee: number;
  sample: boolean;
}

export interface FilmData {
  preview: boolean;
  farmers: Partial<Record<FilmFarmer['key'], FilmFarmer>>;
  network: { districts: number; farmers: number; villages: number; sample: boolean } | null;
  share: { min: number; max: number } | null;
  sieve: { foreignMatter: string; khesari: string | null; sample: boolean } | null;
  broken: { result: string; limit: string; sample: boolean } | null;
  products: FilmProduct[];
  lab: FilmLabCard[];
  held: FilmHeldBack | null;
  store: { name: string; address: string; sample: boolean } | null;
  delivery: FilmDelivery | null;
  reviews: { items: PublicReview[]; sample: boolean } | null;
}

export interface FilmRaw {
  stories: PublicFarmerStory[] | null;
  network: PublicNetwork | null;
  products: PublicProductItem[] | null;
  reports: PublicLabReport[] | null;
  reviews: { summary: PublicReviewSummary; items: PublicReview[] } | null;
  stores: PublicStore[] | null;
  zones: (ServiceabilityResult | null)[];
}

const BLOCKS_HI: Record<string, string> = {
  Jagdishpur: 'जगदीशपुर',
  Meral: 'मेराल',
  Benipur: 'बेनीपुर',
};
const STATES: Record<string, BiText> = {
  BR: { en: 'Bihar', hi: 'बिहार' },
  JH: { en: 'Jharkhand', hi: 'झारखंड' },
};
const LAB_ORDER: PublicProductSlug[] = ['everyday-rice', 'chana-dal', 'sattu', 'makhana'];
const FARMER_KEYS = ['ramnath', 'sunita', 'kavita'] as const;
const DELIVERY_PINCODES = ['831005', '831011'];

/**
 * FPOs are shown by initials. One registered company name contains a GI name, which may not appear
 * before registration.
 */
export function initials(name: string): string {
  return name
    .replace(/\bLimited\b/i, 'Ltd')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

/** "Max 14.0%" reads as "≤14%". */
export function shortLimit(limit: string): string {
  return limit.replace(/^Max\s+/i, '≤').replace(/(\d)\.0(?=\D|$)/g, '$1');
}

function labRow(r: PublicLabResultRow): FilmLabRow {
  return {
    name: { en: r.parameter, hi: r.parameterHi || r.parameter },
    result: r.result,
    limit: shortLimit(r.fssaiLimit),
  };
}

/** Live rows when there are any, the examples when previewing, otherwise nothing. */
function pick<T>(live: T[] | null | undefined, sample: T[], preview: boolean) {
  if (live && live.length > 0) return { rows: live, sample: false };
  return { rows: preview ? sample : [], sample: true };
}

export function buildFilmData(raw: FilmRaw, preview: boolean): FilmData {
  const stories = pick(raw.stories, FALLBACK_FARMER_STORIES, preview);
  const reports = pick(raw.reports, FALLBACK_LAB_REPORTS, preview);
  const reviews = pick(raw.reviews?.items, FALLBACK_REVIEWS.items, preview);
  const stores = pick(raw.stores, FALLBACK_STORES, preview);

  const farmers: FilmData['farmers'] = {};
  for (const key of FARMER_KEYS) {
    // A story taken down when consent is withdrawn simply stops matching here.
    const s = stories.rows.find((x) => x.slug.startsWith(`${key}-`));
    if (!s) continue;
    const block = s.villageOrBlock.replace(/\s+block$/i, '');
    const district = districtName(s.district);
    const state = STATES[s.stateCode] ?? { en: s.stateCode, hi: s.stateCode };
    farmers[key] = {
      key,
      name: { en: s.farmerName, hi: s.farmerNameHi || s.farmerName },
      place: { en: `${block}, ${district.en}`, hi: `${BLOCKS_HI[block] ?? block}, ${district.hi}` },
      districtChip: { en: `${district.en}, ${state.en}`, hi: `${district.hi}, ${state.hi}` },
      crop: { en: s.cropLabel, hi: s.cropLabelHi || s.cropLabel },
      fpo: initials(s.fpoName),
      fact: key === 'kavita' ? { en: s.checkedFact, hi: s.checkedFactHi || s.checkedFact } : null,
      sample: stories.sample,
    };
  }

  const liveNetwork = raw.network && raw.network.districts?.length > 0 ? raw.network : null;
  const network = liveNetwork ?? (preview ? FALLBACK_NETWORK : null);

  const shares = PRODUCT_CATALOG.flatMap((p) => (p.rupeeSplit ? [p.rupeeSplit.farmer] : []));

  const published = (slug: string) =>
    reports.rows.find((r) => r.productSlug === slug && r.status === 'PUBLISHED');
  const rowOf = (slug: string, start: string) =>
    published(slug)?.results.find((r) => r.parameter.toLowerCase().startsWith(start));

  const products = PRODUCT_CATALOG.flatMap((meta): FilmProduct[] => {
    const live = raw.products?.find((p) => p.slug === meta.slug && p.sellingPriceInr > 0);
    if (!live && !preview) return [];
    const report = published(meta.slug);
    const own = reviews.sample ? [] : reviews.rows.filter((r) => r.productSlug === meta.slug);
    return [
      {
        slug: meta.slug,
        // Catalogue names switch to the GI name only after registration.
        name: { en: meta.nameEn, hi: meta.nameHi },
        district: districtName(live?.sourcingDistrict || meta.sourcingDistrict),
        fpo: report?.sourcingFpo ? initials(report.sourcingFpo) : null,
        pack: live?.packSizeLabel || meta.packSizeLabel,
        price: live?.sellingPriceInr ?? meta.fallbackPriceInr,
        mrp: live && live.mrpInr > 0 ? live.mrpInr : meta.fallbackMrpInr,
        milledOn: live?.latestMillingDate ?? report?.millingDate ?? null,
        stars:
          own.length >= MIN_REVIEWS_FOR_STARS
            ? {
                average: Math.round((own.reduce((a, r) => a + r.rating, 0) / own.length) * 10) / 10,
                count: own.length,
              }
            : null,
        sample: !live,
      },
    ];
  });

  const lab = LAB_ORDER.flatMap((slug): FilmLabCard[] => {
    const r = published(slug);
    if (!r) return [];
    const meta = PRODUCT_CATALOG.find((p) => p.slug === slug);
    return [
      {
        batch: r.batchCode,
        slug,
        name: { en: meta?.nameEn ?? r.productName, hi: meta?.nameHi ?? r.productNameHi },
        reportNumber: r.reportNumber,
        rows: r.results.slice(0, 5).map(labRow),
        sample: reports.sample,
      },
    ];
  });

  const heldReport = reports.rows.find(
    (r) => r.status === 'HELD_BACK' && r.productSlug === 'makhana',
  );
  const failed = heldReport?.results.find((r) => !r.passed);
  const passed = published('makhana');
  const again = passed?.results.find((r) => r.parameter === failed?.parameter && r.passed);

  const fm = rowOf('chana-dal', 'foreign matter');
  const khesari = rowOf('chana-dal', 'khesari');
  const broken = rowOf('everyday-rice', 'broken');

  const shop = stores.rows.find((s) => s.status === 'OPERATIONAL' && s.type === 'FLAGSHIP');

  const liveZones = raw.zones.filter((z): z is ServiceabilityResult => !!z && z.serviceable);
  const zones =
    liveZones.length > 0
      ? liveZones
      : preview
        ? DELIVERY_PINCODES.flatMap((p) => LOCAL_DELIVERY_ZONES[p] ?? [])
        : [];
  const first = zones[0];
  const same = zones.filter(
    (z) =>
      z.deliveryDays.join() === first?.deliveryDays.join() &&
      z.minimumOrderInr === first?.minimumOrderInr &&
      z.deliveryFeeInr === first?.deliveryFeeInr,
  );

  // Three reviews, always including a three-star one that has a named reply.
  const critical = reviews.rows.find((r) => r.rating <= 3 && r.replyText && r.replyBy);
  const others = reviews.rows.filter((r) => r !== critical).slice(0, critical ? 2 : 3);
  const shown = critical ? [others[0], critical, others[1]].filter((r) => r !== undefined) : others;

  return {
    preview,
    farmers,
    network: network
      ? {
          districts: network.districts.length,
          farmers: network.farmers,
          villages: network.villages,
          sample: !liveNetwork,
        }
      : null,
    share: shares.length ? { min: Math.min(...shares), max: Math.max(...shares) } : null,
    sieve: fm
      ? { foreignMatter: fm.result, khesari: khesari?.result ?? null, sample: reports.sample }
      : null,
    broken: broken
      ? { result: broken.result, limit: shortLimit(broken.fssaiLimit), sample: reports.sample }
      : null,
    products,
    lab,
    held:
      heldReport && failed
        ? {
            batch: heldReport.batchCode,
            row: labRow(failed),
            retest: passed && again ? { batch: passed.batchCode, result: again.result } : null,
            sample: reports.sample,
          }
        : null,
    store: shop ? { name: shop.name, address: shop.addressLine, sample: stores.sample } : null,
    delivery: first
      ? {
          localities: same.flatMap((z) => (z.locality ? [z.locality] : [])),
          days: first.deliveryDays,
          minimum: first.minimumOrderInr ?? 0,
          fee: first.deliveryFeeInr ?? 0,
          sample: liveZones.length === 0,
        }
      : null,
    reviews: shown.length ? { items: shown, sample: reviews.sample } : null,
  };
}

export async function getFilmData(preview: boolean): Promise<FilmData> {
  const [stories, network, products, reports, reviews, stores, ...zones] = await Promise.all([
    publicGet<FilmRaw['stories']>('/farmers', null),
    publicGet<FilmRaw['network']>('/network', null),
    publicGet<FilmRaw['products']>('/products', null),
    publicGet<FilmRaw['reports']>('/lab-reports', null),
    publicGet<FilmRaw['reviews']>('/reviews', null),
    publicGet<FilmRaw['stores']>('/stores', null),
    ...DELIVERY_PINCODES.map((p) =>
      publicGet<ServiceabilityResult | null>(`/serviceability?pincode=${p}`, null),
    ),
  ]);
  return buildFilmData({ stories, network, products, reports, reviews, stores, zones }, preview);
}
