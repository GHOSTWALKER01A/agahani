import type { PublicFarmerStory, PublicLabReport, PublicReview } from '@agahani/shared';
import type { Locale } from '@/core/i18n/locale-provider';
import {
  FALLBACK_FARMER_STORIES,
  FALLBACK_LAB_REPORTS,
  FALLBACK_REVIEWS,
} from '@/features/hero/fallbacks.data';

export type HeroSlideCategory = 'farmer' | 'consumer' | 'lab';

export interface HeroSlide {
  id: string;
  category: HeroSlideCategory;
  imageSrc: string;
  imageAltEn: string;
  imageAltHi: string;
  imagePosition: string;
  badgeEn: string;
  badgeHi: string;
  titleEn: string;
  titleHi: string;
  quoteEn: string;
  quoteHi: string;
  proofEn: string;
  proofHi: string;
  rating?: number;
  story?: PublicFarmerStory;
  href?: string;
  ctaEn?: string;
  ctaHi?: string;
}

export function formatLabFindings(report: PublicLabReport, locale: Locale): string {
  const passed = report.results.filter((r) => r.passed).length;
  const highlights = report.results
    .slice(0, 2)
    .map((r) => `${locale === 'hi' ? (r.parameterHi ?? r.parameter) : r.parameter}: ${r.result}`)
    .join(' · ');
  return locale === 'hi'
    ? `${highlights} · ${passed}/${report.results.length} मानक पास`
    : `${highlights} · ${passed}/${report.results.length} passed`;
}

export function buildHeroSlides(
  stories: PublicFarmerStory[],
  reviews: PublicReview[],
  reports: PublicLabReport[],
): HeroSlide[] {
  const s = stories.length >= 3 ? stories : FALLBACK_FARMER_STORIES;
  const rList = reviews.length >= 2 ? reviews : FALLBACK_REVIEWS.items;
  const publishedReports = reports.filter((r) => r.status === 'PUBLISHED');
  const labs =
    publishedReports.length >= 3
      ? publishedReports
      : FALLBACK_LAB_REPORTS.filter((r) => r.status === 'PUBLISHED');

  const farmer0 = s[0] ?? FALLBACK_FARMER_STORIES[0]!;
  const farmer1 = s[1] ?? FALLBACK_FARMER_STORIES[1]!;
  const farmer2 = s[2] ?? FALLBACK_FARMER_STORIES[2]!;

  const revSattu =
    rList.find((r) => r.productSlug === 'sattu') ?? rList[0] ?? FALLBACK_REVIEWS.items[0]!;
  const revBesan =
    rList.find((r) => r.productSlug === 'besan') ??
    rList[2] ??
    rList[1] ??
    FALLBACK_REVIEWS.items[2]!;

  const labSattu =
    labs.find((l) => l.productSlug === 'sattu') ?? labs[0] ?? FALLBACK_LAB_REPORTS[0]!;
  const labChana =
    labs.find((l) => l.productSlug === 'chana-dal') ?? labs[1] ?? FALLBACK_LAB_REPORTS[1]!;
  const labRice =
    labs.find((l) => l.productSlug === 'everyday-rice') ?? labs[2] ?? FALLBACK_LAB_REPORTS[2]!;

  return [
    {
      id: `farmer-${farmer0.id}`,
      category: 'farmer',
      imageSrc: '/images/hero-farmer-field.jpg',
      imageAltEn:
        'Woman farmer winnowing newly harvested paddy grain on an earthen threshing floor at golden hour',
      imageAltHi: 'खलिहान में सुनहरी धूप में सूप से नया धान ओसाती महिला किसान',
      imagePosition: 'object-center',
      badgeEn: `Farmer · ${farmer0.district}`,
      badgeHi: `किसान · ${farmer0.district}`,
      titleEn: `${farmer0.farmerName}, ${farmer0.villageOrBlock}, ${farmer0.district}`,
      titleHi: `${farmer0.farmerNameHi ?? farmer0.farmerName}, ${farmer0.villageOrBlock}, ${farmer0.district}`,
      quoteEn: farmer0.quoteEn,
      quoteHi: farmer0.quoteOriginal,
      proofEn: farmer0.checkedFact,
      proofHi: farmer0.checkedFactHi ?? farmer0.checkedFact,
      story: farmer0,
      ctaEn: 'Watch story',
      ctaHi: 'कहानी देखें',
    },
    {
      id: `consumer-${revSattu.id}`,
      category: 'consumer',
      imageSrc: '/images/kitchen-litti-sattu.jpg',
      imageAltEn: 'Baked litti-chokha served with chilled spiced sattu sherbet in a steel glass',
      imageAltHi: 'स्टील गिलास में भुने चने का सत्तू शरबत और लिट्टी-चोखा',
      imagePosition: 'object-center',
      badgeEn: `Consumer · ${revSattu.locality}`,
      badgeHi: `ग्राहक · ${revSattu.locality}`,
      titleEn: `${revSattu.customerName}, ${revSattu.locality} · ${revSattu.productName}`,
      titleHi: `${revSattu.customerName}, ${revSattu.locality} · ${revSattu.productName}`,
      quoteEn: revSattu.body,
      quoteHi: revSattu.bodyHi ?? revSattu.body,
      proofEn: `Verified ${revSattu.source === 'STORE_QR' ? 'store pickup' : 'WhatsApp order'} · ${revSattu.monthLabel}`,
      proofHi: `सत्यापित ऑर्डर · ${revSattu.monthLabel}`,
      rating: revSattu.rating,
      href: '#reviews',
      ctaEn: 'Read reviews',
      ctaHi: 'समीक्षाएं पढ़ें',
    },
    {
      id: `lab-${labSattu.batchCode}`,
      category: 'lab',
      imageSrc: '/images/katori-sattu.jpg',
      imageAltEn: 'Freshly stone-milled roasted chana sattu inspected in a steel katori',
      imageAltHi: 'स्टील की कटोरी में ताज़ा पिसा भुना चना सत्तू',
      imagePosition: 'object-center',
      badgeEn: `NABL Lab · ${labSattu.nablCertNo}`,
      badgeHi: `NABL लैब · ${labSattu.nablCertNo}`,
      titleEn: `${labSattu.labName} · Batch ${labSattu.batchCode}`,
      titleHi: `${labSattu.labName} · बैच ${labSattu.batchCode}`,
      quoteEn: labSattu.summaryEn,
      quoteHi: labSattu.summaryHi,
      proofEn: formatLabFindings(labSattu, 'en'),
      proofHi: formatLabFindings(labSattu, 'hi'),
      href: `/tests/${encodeURIComponent(labSattu.batchCode)}`,
      ctaEn: 'Inspect lab report',
      ctaHi: 'लैब रिपोर्ट देखें',
    },
    {
      id: `farmer-${farmer1.id}`,
      category: 'farmer',
      imageSrc: '/images/farmer-ramnath.jpg',
      imageAltEn: `Portrait of ${farmer1.farmerName} from ${farmer1.villageOrBlock}, ${farmer1.district}`,
      imageAltHi: `${farmer1.villageOrBlock}, ${farmer1.district} के किसान ${farmer1.farmerNameHi ?? farmer1.farmerName}`,
      imagePosition: 'object-[50%_20%]',
      badgeEn: `Farmer · ${farmer1.district}`,
      badgeHi: `किसान · ${farmer1.district}`,
      titleEn: `${farmer1.farmerName}, ${farmer1.villageOrBlock}, ${farmer1.district}`,
      titleHi: `${farmer1.farmerNameHi ?? farmer1.farmerName}, ${farmer1.villageOrBlock}, ${farmer1.district}`,
      quoteEn: farmer1.quoteEn,
      quoteHi: farmer1.quoteOriginal,
      proofEn: farmer1.checkedFact,
      proofHi: farmer1.checkedFactHi ?? farmer1.checkedFact,
      story: farmer1,
      ctaEn: 'Watch story',
      ctaHi: 'कहानी देखें',
    },
    {
      id: `consumer-${revBesan.id}`,
      category: 'consumer',
      imageSrc: '/images/kadma-store.jpg',
      imageAltEn: 'Agahani Kadma counter with open grain trays and dated pouches on display',
      imageAltHi: 'अगहनी कदमा स्टोर का काउंटर, अनाज के नमूने और तारीख वाले पैकेट',
      imagePosition: 'object-center',
      badgeEn: `Store Consumer · ${revBesan.locality}`,
      badgeHi: `स्टोर ग्राहक · ${revBesan.locality}`,
      titleEn: `${revBesan.customerName}, ${revBesan.locality} · ${revBesan.productName}`,
      titleHi: `${revBesan.customerName}, ${revBesan.locality} · ${revBesan.productName}`,
      quoteEn: revBesan.body,
      quoteHi: revBesan.bodyHi ?? revBesan.body,
      proofEn: `Verified store pickup · ${revBesan.monthLabel}`,
      proofHi: `स्टोर से खरीद सत्यापित · ${revBesan.monthLabel}`,
      rating: revBesan.rating,
      href: '#reviews',
      ctaEn: 'Read reviews',
      ctaHi: 'समीक्षाएं पढ़ें',
    },
    {
      id: `lab-${labChana.batchCode}`,
      category: 'lab',
      imageSrc: '/images/katori-chana-dal.jpg',
      imageAltEn: 'Unpolished split desi chana dal inspected in a steel katori',
      imageAltHi: 'स्टील की कटोरी में बिना पॉलिश देसी चना दाल',
      imagePosition: 'object-center',
      badgeEn: `NABL Lab · ${labChana.nablCertNo}`,
      badgeHi: `NABL लैब · ${labChana.nablCertNo}`,
      titleEn: `${labChana.labName} · Batch ${labChana.batchCode}`,
      titleHi: `${labChana.labName} · बैच ${labChana.batchCode}`,
      quoteEn: labChana.summaryEn,
      quoteHi: labChana.summaryHi,
      proofEn: formatLabFindings(labChana, 'en'),
      proofHi: formatLabFindings(labChana, 'hi'),
      href: `/tests/${encodeURIComponent(labChana.batchCode)}`,
      ctaEn: 'Inspect lab report',
      ctaHi: 'लैब रिपोर्ट देखें',
    },
    {
      id: `farmer-${farmer2.id}`,
      category: 'farmer',
      imageSrc: '/images/farmer-kavita.jpg',
      imageAltEn: `Portrait of ${farmer2.farmerName} from ${farmer2.villageOrBlock}, ${farmer2.district}`,
      imageAltHi: `${farmer2.villageOrBlock}, ${farmer2.district} की किसान ${farmer2.farmerNameHi ?? farmer2.farmerName}`,
      imagePosition: 'object-[50%_20%]',
      badgeEn: `Farmer · ${farmer2.district}`,
      badgeHi: `किसान · ${farmer2.district}`,
      titleEn: `${farmer2.farmerName}, ${farmer2.villageOrBlock}, ${farmer2.district}`,
      titleHi: `${farmer2.farmerNameHi ?? farmer2.farmerName}, ${farmer2.villageOrBlock}, ${farmer2.district}`,
      quoteEn: farmer2.quoteEn,
      quoteHi: farmer2.quoteOriginal,
      proofEn: farmer2.checkedFact,
      proofHi: farmer2.checkedFactHi ?? farmer2.checkedFact,
      story: farmer2,
      ctaEn: 'Watch story',
      ctaHi: 'कहानी देखें',
    },
    {
      id: `lab-${labRice.batchCode}`,
      category: 'lab',
      imageSrc: '/images/katori-everyday-rice.jpg',
      imageAltEn: 'Medium-grain Swarna rice inspected in a steel katori before packing',
      imageAltHi: 'पैकिंग से पहले स्टील की कटोरी में रोज़ाना स्वर्णा चावल',
      imagePosition: 'object-center',
      badgeEn: `NABL Lab · ${labRice.nablCertNo}`,
      badgeHi: `NABL लैब · ${labRice.nablCertNo}`,
      titleEn: `${labRice.labName} · Batch ${labRice.batchCode}`,
      titleHi: `${labRice.labName} · बैच ${labRice.batchCode}`,
      quoteEn: labRice.summaryEn,
      quoteHi: labRice.summaryHi,
      proofEn: formatLabFindings(labRice, 'en'),
      proofHi: formatLabFindings(labRice, 'hi'),
      href: `/tests/${encodeURIComponent(labRice.batchCode)}`,
      ctaEn: 'Inspect lab report',
      ctaHi: 'लैब रिपोर्ट देखें',
    },
  ];
}
