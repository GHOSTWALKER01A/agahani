import type {
  PublicFarmerStory,
  PublicLabReport,
  PublicNetwork,
  PublicProductItem,
  PublicReview,
  PublicReviewSummary,
  PublicStore,
  ServiceabilityResult,
} from '@agahani/shared';
import {
  FALLBACK_FARMER_STORIES,
  FALLBACK_LAB_REPORTS,
  FALLBACK_NETWORK,
  FALLBACK_REVIEWS,
  FALLBACK_STORES,
  PRODUCT_CATALOG,
} from './content';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

/** Server-side read from the public API. Falls back gracefully if API is unreachable or unseeded. */
export async function publicGet<T>(path: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${API_URL}/api/v1/public${path}`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function getHomePageData() {
  const [storesRaw, networkRaw, productsRaw, storiesRaw, reviewsRaw, reportsRaw] = await Promise.all([
    publicGet<PublicStore[]>('/stores', []),
    publicGet<PublicNetwork>('/network', FALLBACK_NETWORK),
    publicGet<PublicProductItem[]>('/products', []),
    publicGet<PublicFarmerStory[]>('/farmers', []),
    publicGet<{ summary: PublicReviewSummary; items: PublicReview[] }>('/reviews', FALLBACK_REVIEWS),
    publicGet<PublicLabReport[]>('/lab-reports', []),
  ]);

  const stores = Array.isArray(storesRaw) && storesRaw.length > 0 ? storesRaw : FALLBACK_STORES;
  const network: PublicNetwork =
    Array.isArray(networkRaw?.districts) && networkRaw.districts.length > 0
      ? {
          farmers: networkRaw.farmers ?? 0,
          villages: networkRaw.villages ?? 0,
          batchesTested: networkRaw.batchesTested ?? 0,
          districts: networkRaw.districts.map((d) => ({
            ...d,
            fpos: d.fpos ?? 0,
            members: d.members ?? 0,
            crops: Array.isArray(d.crops) ? d.crops : [],
          })),
        }
      : FALLBACK_NETWORK;
  const stories = storiesRaw.length > 0 ? storiesRaw : FALLBACK_FARMER_STORIES;
  const reviews = reviewsRaw.items.length > 0 ? reviewsRaw : FALLBACK_REVIEWS;
  const reports = reportsRaw.length > 0 ? reportsRaw : FALLBACK_LAB_REPORTS;

  const bySlug = new Map(productsRaw.map((p) => [p.slug, p]));
  const todayMs = Date.now();
  const products: PublicProductItem[] = PRODUCT_CATALOG.map((meta) => {
    const live = bySlug.get(meta.slug);
    const fallbackMillingDate = new Date(todayMs - meta.fallbackMillingDaysAgo * 86_400_000).toISOString().slice(0, 10);
    const sellingPrice = live && live.sellingPriceInr > 0 ? live.sellingPriceInr : meta.fallbackPriceInr;
    const pricePerKg = Math.round((sellingPrice / meta.packSizeKg) * 10) / 10;
    const matchingReport = reports.find((r) => r.productSlug === meta.slug && r.status === 'PUBLISHED');

    return {
      slug: meta.slug,
      name: meta.nameEn,
      nameHi: meta.nameHi,
      packSizeLabel: live?.packSizeLabel || meta.packSizeLabel,
      packSizeKg: live?.packSizeKg || meta.packSizeKg,
      sellingPriceInr: sellingPrice,
      mrpInr: live && live.mrpInr > 0 ? live.mrpInr : meta.fallbackMrpInr,
      pricePerKgInr: pricePerKg,
      marketAvgPerKgInr: live?.marketAvgPerKgInr ?? meta.marketAvgPerKgInr,
      marketCheckedOn: live?.marketCheckedOn ?? meta.marketCheckedOn,
      marketComparedAgainst: live?.marketComparedAgainst ?? meta.marketComparedAgainstEn,
      latestBatchCode: live?.latestBatchCode ?? matchingReport?.batchCode ?? meta.fallbackBatchCode,
      latestMillingDate: live?.latestMillingDate ?? matchingReport?.millingDate ?? fallbackMillingDate,
      sourcingDistrict: live?.sourcingDistrict ?? meta.sourcingDistrict,
      giIndication: live?.giIndication ?? 'NONE',
      hasLabReport: Boolean(live?.hasLabReport || matchingReport),
    };
  });

  return { stores, network, products, stories, reviews, reports };
}

export async function getAllLabReports(): Promise<PublicLabReport[]> {
  const rows = await publicGet<PublicLabReport[]>('/lab-reports', []);
  return rows.length > 0 ? rows : FALLBACK_LAB_REPORTS;
}

export async function getLabReportByBatch(batch: string): Promise<PublicLabReport | null> {
  const live = await publicGet<PublicLabReport | null>(`/lab-reports/${encodeURIComponent(batch)}`, null);
  if (live) return live;
  return FALLBACK_LAB_REPORTS.find((r) => r.batchCode.toLowerCase() === batch.trim().toLowerCase()) ?? null;
}

export async function getAllFarmerStories(): Promise<PublicFarmerStory[]> {
  const rows = await publicGet<PublicFarmerStory[]>('/farmers', []);
  return rows.length > 0 ? rows : FALLBACK_FARMER_STORIES;
}

/** Client-side fallback serviceability table matching DeliveryZone seed data if API is offline. */
export const LOCAL_DELIVERY_ZONES: Record<string, ServiceabilityResult> = {
  '831005': {
    pincode: '831005',
    serviceable: true,
    status: 'LIVE',
    city: 'Jamshedpur',
    state: 'Jharkhand',
    locality: 'Kadma',
    localities: ['Kadma Market', 'Uliyan', 'Shastri Nagar', 'BH Area'],
    deliveryDays: ['Tuesday', 'Friday'],
    nextDeliveryDay: 'Tuesday',
    orderCutoff: '8:00 pm the day before',
    minimumOrderInr: 250,
    deliveryFeeInr: 0,
    messageEn: 'Yes, we deliver to Kadma (831005). Next delivery: Tuesday. Order by 8 pm the day before.',
    messageHi: 'हाँ, हम कदमा (831005) में डिलीवरी करते हैं। अगली डिलीवरी: मंगलवार। एक दिन पहले रात 8 बजे तक ऑर्डर करें।',
  },
  '831011': {
    pincode: '831011',
    serviceable: true,
    status: 'LIVE',
    city: 'Jamshedpur',
    state: 'Jharkhand',
    locality: 'Sonari',
    localities: ['Sonari Main Road', 'Adarsh Nagar', 'Khuntadih', 'Rivers Meet'],
    deliveryDays: ['Tuesday', 'Friday'],
    nextDeliveryDay: 'Tuesday',
    orderCutoff: '8:00 pm the day before',
    minimumOrderInr: 250,
    deliveryFeeInr: 0,
    messageEn: 'Yes, we deliver to Sonari (831011). Next delivery: Tuesday. Order by 8 pm the day before.',
    messageHi: 'हाँ, हम सोनारी (831011) में डिलीवरी करते हैं। अगली डिलीवरी: मंगलवार। एक दिन पहले रात 8 बजे तक ऑर्डर करें।',
  },
  '831001': {
    pincode: '831001',
    serviceable: false,
    status: 'COMING_SOON',
    city: 'Jamshedpur',
    state: 'Jharkhand',
    locality: 'Bistupur',
    localities: ['Bistupur Market', 'Northern Town', 'Contractors Area', 'Circuit House Area'],
    deliveryDays: ['Wednesday', 'Saturday'],
    nextDeliveryDay: 'Wednesday',
    orderCutoff: '8:00 pm the day before',
    minimumOrderInr: 300,
    deliveryFeeInr: 20,
    messageEn: 'Bistupur (831001) is opening soon. Leave your details and we’ll tell you the day we arrive.',
    messageHi: 'बिष्टुपुर (831001) में जल्द डिलीवरी शुरू हो रही है। अपना विवरण छोड़ें, शुरू होते ही हम आपको बताएंगे।',
  },
};
