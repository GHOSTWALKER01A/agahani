import type { PublicProductSlug } from '@agahani/shared';
import { GI_AUTHORISED } from '@/core/config/site';

export interface ProductStaticMeta {
  slug: PublicProductSlug;
  nameEn: string;
  nameHi: string;
  packSizeLabel: string;
  packSizeKg: number;
  useEn: string;
  useHi: string;
  katoriImage: string;
  fallbackPriceInr: number;
  fallbackMrpInr: number;
  marketAvgPerKgInr: number;
  marketComparedAgainstEn: string;
  marketComparedAgainstHi: string;
  marketCheckedOn: string;
  priceWhyNoteEn: string;
  priceWhyNoteHi: string;
  fallbackBatchCode: string;
  fallbackMillingDaysAgo: number;
  sourcingDistrict: string;
  giOnly: boolean;
  /** Seasonal ₹100 split breakdown (enabled only when published from procurement data). */
  rupeeSplit?: {
    farmer: number;
    milling: number;
    packing: number;
    delivery: number;
    margin: number;
  };
}

export const PRODUCT_CATALOG: ProductStaticMeta[] = [
  {
    slug: 'everyday-rice',
    nameEn: 'Everyday rice',
    nameHi: 'रोज़ाना चावल',
    packSizeLabel: '5 kg',
    packSizeKg: 5,
    useEn: 'Medium-grain Swarna & MTU-7029 for daily dal-bhaat',
    useHi: 'रोज़ के दाल-भात के लिए मध्यम दाने का स्वर्णा चावल',
    katoriImage: '/images/katori-everyday-rice.jpg',
    fallbackPriceInr: 299,
    fallbackMrpInr: 320,
    marketAvgPerKgInr: 62,
    marketComparedAgainstEn: 'Average of 3 branded 5 kg packs in Jamshedpur',
    marketComparedAgainstHi: 'जमशेदपुर में 3 ब्रांडेड 5 किग्रा पैक का औसत',
    marketCheckedOn: '2026-11-20',
    priceWhyNoteEn:
      'Priced below branded supermarket packs by buying straight from Palamu & Garhwa FPOs.',
    priceWhyNoteHi: 'पलामू और गढ़वा के एफपीओ से सीधी खरीद के कारण बाज़ार के औसत से कम दाम।',
    fallbackBatchCode: 'B2611-01',
    fallbackMillingDaysAgo: 4,
    sourcingDistrict: 'Palamu',
    giOnly: false,
    rupeeSplit: { farmer: 64, milling: 11, packing: 8, delivery: 9, margin: 8 },
  },
  {
    slug: 'katarni-rice',
    nameEn: GI_AUTHORISED ? 'Katarni rice' : 'Aromatic short-grain rice',
    nameHi: GI_AUTHORISED ? 'कतरनी चावल' : 'सुगंधित छोटा चावल',
    packSizeLabel: '1 kg',
    packSizeKg: 1,
    useEn: 'Traditional Bhagalpur variety for kheer, pulao and feasts',
    useHi: 'खीर, पुलाव और त्योहारों के लिए सुगंधित छोटा दाना',
    katoriImage: '/images/katori-katarni-rice.jpg',
    fallbackPriceInr: 165,
    fallbackMrpInr: 180,
    marketAvgPerKgInr: 158,
    marketComparedAgainstEn: 'Average of 3 branded 1 kg aromatic rice packs in Jamshedpur',
    marketComparedAgainstHi: 'जमशेदपुर में 3 ब्रांडेड 1 किग्रा सुगंधित चावल पैक का औसत',
    marketCheckedOn: '2026-11-20',
    priceWhyNoteEn:
      '₹7/kg above market average: identity-preserved single-origin lots, milled in small batches, batch-tested.',
    priceWhyNoteHi: 'बाज़ार औसत से ₹7/किग्रा अधिक: अलग-अलग लॉट में कुटाई, मिलिंग तारीख और लैब जांच सहित।',
    fallbackBatchCode: 'B2611-05',
    fallbackMillingDaysAgo: 3,
    sourcingDistrict: 'Bhagalpur',
    giOnly: true,
    rupeeSplit: { farmer: 66, milling: 10, packing: 8, delivery: 8, margin: 8 },
  },
  {
    slug: 'chana-dal',
    nameEn: 'Chana dal',
    nameHi: 'चना दाल',
    packSizeLabel: '1 kg',
    packSizeKg: 1,
    useEn: 'Split desi chana for tadka, chana ghugni and puran',
    useHi: 'तड़का, घुघनी और पूरन के लिए देसी चना दाल',
    katoriImage: '/images/katori-chana-dal.jpg',
    fallbackPriceInr: 125,
    fallbackMrpInr: 135,
    marketAvgPerKgInr: 128,
    marketComparedAgainstEn: 'Average of 3 branded 1 kg chana dal packs in Jamshedpur',
    marketComparedAgainstHi: 'जमशेदपुर में 3 ब्रांडेड 1 किग्रा चना दाल पैक का औसत',
    marketCheckedOn: '2026-11-20',
    priceWhyNoteEn: 'Unpolished split desi chana with no artificial colour or khesari admixture.',
    priceWhyNoteHi: 'बिना पॉलिश और बिना कृत्रिम रंग की देसी चना दाल।',
    fallbackBatchCode: 'B2611-02',
    fallbackMillingDaysAgo: 5,
    sourcingDistrict: 'Garhwa',
    giOnly: false,
    rupeeSplit: { farmer: 65, milling: 11, packing: 7, delivery: 9, margin: 8 },
  },
  {
    slug: 'tur-dal',
    nameEn: 'Tur dal',
    nameHi: 'अरहर दाल',
    packSizeLabel: '1 kg',
    packSizeKg: 1,
    useEn: 'Rainfed Jharkhand arhar with rich earthy aroma for daily dal',
    useHi: 'दैनिक दाल के लिए झारखंड की सोंधी अरहर दाल',
    katoriImage: '/images/farmer-birsa.jpg',
    fallbackPriceInr: 175,
    fallbackMrpInr: 190,
    marketAvgPerKgInr: 179,
    marketComparedAgainstEn: 'Average of 3 branded 1 kg tur dal packs in Jamshedpur',
    marketComparedAgainstHi: 'जमशेदपुर में 3 ब्रांडेड 1 किग्रा अरहर दाल पैक का औसत',
    marketCheckedOn: '2026-11-20',
    priceWhyNoteEn: 'Unpolished dry-land arhar sorted for uniform grain size.',
    priceWhyNoteHi: 'बिना तेल पॉलिश की एकसार दाने वाली अरहर दाल।',
    fallbackBatchCode: 'B2611-06',
    fallbackMillingDaysAgo: 6,
    sourcingDistrict: 'Garhwa',
    giOnly: false,
    rupeeSplit: { farmer: 67, milling: 10, packing: 7, delivery: 8, margin: 8 },
  },
  {
    slug: 'besan',
    nameEn: 'Besan',
    nameHi: 'बेसन',
    packSizeLabel: '500 g',
    packSizeKg: 0.5,
    useEn: 'Stone-milled from desi chana for kadhi, pakora and laddoo',
    useHi: 'कढ़ी, पकौड़ी और लड्डू के लिए देसी चने का बेसन',
    katoriImage: '/images/katori-besan.jpg',
    fallbackPriceInr: 69,
    fallbackMrpInr: 75,
    marketAvgPerKgInr: 136,
    marketComparedAgainstEn: 'Average of 3 branded 500 g besan packs in Jamshedpur',
    marketComparedAgainstHi: 'जमशेदपुर में 3 ब्रांडेड 500 ग्राम बेसन पैक का औसत',
    marketCheckedOn: '2026-11-20',
    priceWhyNoteEn:
      '₹2/kg above market average: milled 100% from whole desi chana in 90-day shelf-life batches.',
    priceWhyNoteHi: 'बाज़ार औसत से ₹2/किग्रा अधिक: केवल साबुत देसी चने से छोटे बैच में पिसाई।',
    fallbackBatchCode: 'B2611-07',
    fallbackMillingDaysAgo: 4,
    sourcingDistrict: 'Garhwa',
    giOnly: false,
    rupeeSplit: { farmer: 61, milling: 13, packing: 9, delivery: 9, margin: 8 },
  },
  {
    slug: 'sattu',
    nameEn: 'Sattu',
    nameHi: 'सत्तू',
    packSizeLabel: '500 g',
    packSizeKg: 0.5,
    useEn: 'Slow-roasted chana flour for litti, paratha and chilled sherbet',
    useHi: 'लिट्टी, पराठा और ठंडे शरबत के लिए भुने चने का सत्तू',
    katoriImage: '/images/katori-sattu.jpg',
    fallbackPriceInr: 95,
    fallbackMrpInr: 105,
    marketAvgPerKgInr: 184,
    marketComparedAgainstEn: 'Average of 3 branded 500 g sattu packs in Jamshedpur',
    marketComparedAgainstHi: 'जमशेदपुर में 3 ब्रांडेड 500 ग्राम सत्तू पैक का औसत',
    marketCheckedOn: '2026-11-20',
    priceWhyNoteEn:
      '₹6/kg above market average: every batch undergoes microbiological and ash testing since sattu is eaten uncooked.',
    priceWhyNoteHi: 'बाज़ार औसत से ₹6/किग्रा अधिक: बिना पकाए खाए जाने के कारण हर बैच की सूक्ष्मजीव जांच।',
    fallbackBatchCode: 'B2611-03',
    fallbackMillingDaysAgo: 4,
    sourcingDistrict: 'Garhwa',
    giOnly: false,
    rupeeSplit: { farmer: 58, milling: 15, packing: 10, delivery: 9, margin: 8 },
  },
  {
    slug: 'makhana',
    nameEn: GI_AUTHORISED ? 'Mithila makhana' : 'Makhana',
    nameHi: 'मखाना',
    packSizeLabel: '200 g',
    packSizeKg: 0.2,
    useEn: '5-suta+ graded fox nuts for roasting, kheer and Chhath prasad',
    useHi: 'भुनने, खीर और छठ प्रसाद के लिए 5-सुता ग्रेड मखाना',
    katoriImage: '/images/kadma-store.jpg',
    fallbackPriceInr: 399,
    fallbackMrpInr: 430,
    marketAvgPerKgInr: 1950,
    marketComparedAgainstEn: 'Average of 3 branded 200 g 5-suta makhana packs in Jamshedpur',
    marketComparedAgainstHi: 'जमशेदपुर में 3 ब्रांडेड 200 ग्राम मखाना पैक का औसत',
    marketCheckedOn: '2026-11-20',
    priceWhyNoteEn:
      '₹45/kg above market average: uniform 5-suta sieve grading, unbleached, and moisture-tested on every batch.',
    priceWhyNoteHi: 'बाज़ार औसत से ₹45/किग्रा अधिक: 5-सुता छलनी ग्रेडिंग, बिना ब्लीच और हर बैच की नमी जांच।',
    fallbackBatchCode: 'B2611-04',
    fallbackMillingDaysAgo: 2,
    sourcingDistrict: 'Darbhanga',
    giOnly: true,
    rupeeSplit: { farmer: 65, milling: 11, packing: 8, delivery: 8, margin: 8 },
  },
];
