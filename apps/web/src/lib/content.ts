import type {
  PublicFarmerStory,
  PublicLabReport,
  PublicNetwork,
  PublicProductItem,
  PublicReview,
  PublicReviewSummary,
  PublicStore,
  PublicProductSlug,
} from '@agahani/shared';

/**
 * Product & compliance config (PDF Section 11):
 *  - Never use "fresh", "pure", "natural", "chemical-free", "best", or "organic" on processed foods.
 *  - GI names ("Katarni rice", "Mithila makhana") appear ONLY when NEXT_PUBLIC_GI_AUTHORISED === 'true'.
 *  - Recipes describe taste and tradition only; zero health claims.
 */
export const GI_AUTHORISED = process.env.NEXT_PUBLIC_GI_AUTHORISED === 'true';

export const SITE = {
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME || 'Agahani',
  fssai: process.env.NEXT_PUBLIC_FSSAI_LICENCE || '',
  eprReg: process.env.NEXT_PUBLIC_EPR_REGISTRATION || '',
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || '',
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '919000000000').replace(/\D/g, ''),
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'hello@agahani.in',
  googleReviewsUrl: process.env.NEXT_PUBLIC_GOOGLE_REVIEWS_URL || '',
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '',
  takeBackBoxLive: process.env.NEXT_PUBLIC_POUCH_TAKEBACK === 'true',
};

export function whatsappUrl(message: string) {
  return `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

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
    priceWhyNoteEn: 'Priced below branded supermarket packs by buying straight from Palamu & Garhwa FPOs.',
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
    priceWhyNoteEn: '₹7/kg above market average: identity-preserved single-origin lots, milled in small batches, batch-tested.',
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
    priceWhyNoteEn: '₹2/kg above market average: milled 100% from whole desi chana in 90-day shelf-life batches.',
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
    priceWhyNoteEn: '₹6/kg above market average: every batch undergoes microbiological and ash testing since sattu is eaten uncooked.',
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
    priceWhyNoteEn: '₹45/kg above market average: uniform 5-suta sieve grading, unbleached, and moisture-tested on every batch.',
    priceWhyNoteHi: 'बाज़ार औसत से ₹45/किग्रा अधिक: 5-सुता छलनी ग्रेडिंग, बिना ब्लीच और हर बैच की नमी जांच।',
    fallbackBatchCode: 'B2611-04',
    fallbackMillingDaysAgo: 2,
    sourcingDistrict: 'Darbhanga',
    giOnly: true,
    rupeeSplit: { farmer: 65, milling: 11, packing: 8, delivery: 8, margin: 8 },
  },
];

export const FALLBACK_FARMER_STORIES: PublicFarmerStory[] = [
  {
    id: 'story-sunita',
    slug: 'sunita-garhwa',
    farmerName: 'Sunita',
    farmerNameHi: 'सुनीता',
    villageOrBlock: 'Meral block',
    district: 'Garhwa',
    stateCode: 'JH',
    cropLabel: 'Desi chana and arhar',
    cropLabelHi: 'देसी चना और अरहर',
    fpoName: 'Garhwa Kisan Producer Company Ltd',
    quoteOriginal: 'पहले बिचौलिए तौल में भी काटते थे और पैसा महीनों बाद मिलता था। अब एफपीओ कांटे पर ही पक्की पर्ची मिलती है।',
    quoteEn: 'Earlier, middlemen deducted from the weight and delayed payment for months. Now we get a printed weight slip right at the FPO counter.',
    checkedFact: 'First lot of 14 quintal desi chana supplied in April 2026',
    checkedFactHi: 'अप्रैल 2026 में 14 क्विंटल देसी चना की पहली खेप दी',
    portraitUrl: '/images/farmer-sunita.jpg',
  },
  {
    id: 'story-ramnath',
    slug: 'ramnath-bhagalpur',
    farmerName: 'Ramnath',
    farmerNameHi: 'रामनाथ',
    villageOrBlock: 'Jagdishpur block',
    district: 'Bhagalpur',
    stateCode: 'BR',
    cropLabel: 'Aromatic short-grain paddy',
    cropLabelHi: 'सुगंधित धान',
    fpoName: 'Bhagalpur Katarni Utpadak Producer Company',
    quoteOriginal: 'हमारा धान अलग लॉट में रखा जाता है और कूटने से पहले नमी जांची जाती है, इसलिए नाम और मेहनत दोनों बचे रहते हैं।',
    quoteEn: 'Our paddy is kept in separate lots and moisture-checked before milling, so both the grain identity and our effort stay intact.',
    checkedFact: 'Moisture checked at intake: 11.8% before milling',
    checkedFactHi: 'कूटने से पहले नमी की जांच: 11.8%',
    portraitUrl: '/images/farmer-ramnath.jpg',
  },
  {
    id: 'story-kavita',
    slug: 'kavita-darbhanga',
    farmerName: 'Kavita',
    farmerNameHi: 'कविता',
    villageOrBlock: 'Benipur block',
    district: 'Darbhanga',
    stateCode: 'BR',
    cropLabel: 'Makhana (5-suta graded)',
    cropLabelHi: 'मखाना (5-सुता ग्रेड)',
    fpoName: 'Darbhanga Makhana Producer Company',
    quoteOriginal: 'तालाब से लावा फोड़ने तक पूरा काम गांव की महिलाएं करती हैं। सही ग्रेड का दाम मिलने से मेहनत का मान बढ़ा है।',
    quoteEn: 'From pond harvest to popping, women in our village handle every step. Getting paid by exact suta grade respects our work.',
    checkedFact: '300 women growers in Darbhanga Makhana Producer Company',
    checkedFactHi: 'दरभंगा मखाना उत्पादक कंपनी में 300 महिला किसान',
    portraitUrl: '/images/farmer-kavita.jpg',
  },
  {
    id: 'story-birsa',
    slug: 'birsa-palamu',
    farmerName: 'Birsa',
    farmerNameHi: 'बिरसा',
    villageOrBlock: 'Chainpur block',
    district: 'Palamu',
    stateCode: 'JH',
    cropLabel: 'Swarna paddy and arhar',
    cropLabelHi: 'स्वर्णा धान और अरहर',
    fpoName: 'Palamu Agri Producer Company Ltd',
    quoteOriginal: 'असली तारीख पैकेट पर छपने से शहर के ग्राहक को भी पता चलता है कि अनाज कब कूटा गया।',
    quoteEn: 'Printing the milling date right on the pouch lets city households know the exact day the grain was milled.',
    checkedFact: 'Supplied 22 quintal kharif paddy in November 2026',
    checkedFactHi: 'नवंबर 2026 में 22 क्विंटल खरीफ धान की आपूर्ति की',
    portraitUrl: '/images/farmer-birsa.jpg',
  },
];

export const FALLBACK_REVIEWS: { summary: PublicReviewSummary; items: PublicReview[] } = {
  summary: {
    totalCount: 3,
    averageRating: 4.3,
    distribution: [
      { stars: 5, count: 2 },
      { stars: 4, count: 0 },
      { stars: 3, count: 1 },
      { stars: 2, count: 0 },
      { stars: 1, count: 0 },
    ],
    showSummaryBar: false, // Shown once >= 20 real reviews exist per Section 3
  },
  items: [
    {
      id: 'rev-1',
      customerName: 'Ananya',
      locality: 'Kadma',
      productSlug: 'sattu',
      productName: 'Sattu',
      rating: 5,
      monthLabel: 'Nov 2026',
      createdAt: '2026-11-18T10:00:00Z',
      body: 'Made sattu sherbet and litti filling on Sunday. The aroma when you open the pouch is noticeably stronger than supermarket packets.',
      bodyHi: 'रविवार को सत्तू शरबत और लिट्टी बनाई। पैकेट खोलते ही भुने चने की खुशबू साफ आती है।',
      verified: true,
      source: 'WHATSAPP_ORDER',
    },
    {
      id: 'rev-2',
      customerName: 'Rakesh',
      locality: 'Sonari',
      productSlug: 'chana-dal',
      productName: 'Chana dal',
      rating: 3,
      monthLabel: 'Nov 2026',
      createdAt: '2026-11-14T10:00:00Z',
      body: 'Dal cooks evenly and tastes right, though my 1 kg pouch arrived three days late because the Tuesday slot was full.',
      bodyHi: 'दाल अच्छी पकती है और स्वाद बढ़िया है, पर मंगलवार का स्लॉट भर जाने से डिलीवरी तीन दिन देर से मिली।',
      verified: true,
      source: 'WHATSAPP_ORDER',
      replyText: 'Thank you for flagging this, Rakesh. We added a second Sonari delivery slot on Fridays from this month so cut-offs hold.',
      replyBy: 'Priya Jha, Operations',
    },
    {
      id: 'rev-3',
      customerName: 'Meera',
      locality: 'Kadma',
      productSlug: 'besan',
      productName: 'Besan',
      rating: 5,
      monthLabel: 'Nov 2026',
      createdAt: '2026-11-10T10:00:00Z',
      body: 'Picked up the 500 g pack from the Kadma counter. Used it for kadhi and pakoras — smooth batter and zero bitterness.',
      bodyHi: 'कदमा काउंटर से 500 ग्राम पैक लिया। कढ़ी और पकौड़ी के लिए बहुत बढ़िया रहा।',
      verified: true,
      source: 'STORE_QR',
    },
  ],
};

export const FALLBACK_NETWORK: PublicNetwork = {
  farmers: 142,
  villages: 86,
  batchesTested: 14,
  districts: [
    { stateCode: 'JH', district: 'Garhwa', fpos: 1, members: 620, crops: ['Desi chana', 'Arhar', 'Paddy'] },
    { stateCode: 'JH', district: 'Palamu', fpos: 1, members: 540, crops: ['Paddy', 'Arhar', 'Chana'] },
    { stateCode: 'BR', district: 'Bhagalpur', fpos: 1, members: 710, crops: ['Aromatic paddy', 'Paddy'] },
    { stateCode: 'BR', district: 'Darbhanga', fpos: 1, members: 860, crops: ['Makhana'] },
    { stateCode: 'BR', district: 'Madhubani', fpos: 1, members: 520, crops: ['Makhana', 'Paddy'] },
    { stateCode: 'BR', district: 'Patna', fpos: 1, members: 390, crops: ['Desi chana', 'Masoor'] },
  ],
};

export const FALLBACK_STORES: PublicStore[] = [
  {
    id: 'store-kadma',
    name: 'Agahani Kadma',
    type: 'FLAGSHIP',
    status: 'OPERATIONAL',
    addressLine: 'Kadma Market Road',
    locality: 'Kadma',
    city: 'Jamshedpur',
    stateCode: 'JH',
    pincode: '831005',
    latitude: 22.8057,
    longitude: 86.1588,
    openedOn: '2026-10-15',
  },
  {
    id: 'store-sonari',
    name: 'Agahani Sonari',
    type: 'EXPERIENCE_CENTRE',
    status: 'UNDER_SETUP',
    addressLine: 'Sonari Main Road',
    locality: 'Sonari',
    city: 'Jamshedpur',
    stateCode: 'JH',
    pincode: '831011',
    latitude: 22.8186,
    longitude: 86.173,
    openedOn: null,
  },
  {
    id: 'store-bistupur',
    name: 'Agahani Bistupur counter',
    type: 'SHOP_IN_SHOP',
    status: 'PLANNED',
    addressLine: 'Bistupur Main Road',
    locality: 'Bistupur',
    city: 'Jamshedpur',
    stateCode: 'JH',
    pincode: '831001',
    latitude: 22.7925,
    longitude: 86.1842,
    openedOn: null,
  },
];

export const FALLBACK_LAB_REPORTS: PublicLabReport[] = [
  {
    id: 'lr-sattu',
    batchCode: 'B2611-03',
    productSlug: 'sattu',
    productName: 'Sattu',
    productNameHi: 'सत्तू',
    packSizeLabel: '500 g',
    millingDate: '2026-11-21',
    sourcingDistrict: 'Garhwa',
    sourcingFpo: 'Garhwa Kisan Producer Company Ltd',
    labName: 'Eastern Food Testing Laboratory (NABL)',
    nablCertNo: 'TC-9412',
    nablScopeUrl: 'https://nabl-india.org',
    reportNumber: 'EFTL/2026/11/0842',
    sampleDrawnOn: '2026-11-22',
    reportIssuedOn: '2026-11-23',
    results: [
      { parameter: 'Moisture', parameterHi: 'नमी', method: 'IS 1011:2002', result: '7.4%', fssaiLimit: 'Max 10.0%', passed: true },
      { parameter: 'Total ash (dry basis)', parameterHi: 'कुल भस्म', method: 'IS 1011:2002', result: '2.6%', fssaiLimit: 'Max 5.0%', passed: true },
      { parameter: 'Acid-insoluble ash', parameterHi: 'अम्ल-अघुलनशील भस्म', method: 'IS 1011:2002', result: '0.09%', fssaiLimit: 'Max 0.3%', passed: true },
      { parameter: 'Coliform / E. coli', parameterHi: 'जीवाणु जांच', method: 'IS 5401-1', result: 'Absent / g', fssaiLimit: 'Absent / g', passed: true },
    ],
    summaryEn: 'Tested for moisture, total ash, acid-insoluble ash, and microbiological safety; all four parameters are within FSSAI limits.',
    summaryHi: 'नमी, कुल भस्म, अम्ल-अघुलनशील भस्म और सूक्ष्मजीव सुरक्षा की जांच की गई; सभी चार मानक FSSAI सीमा के भीतर हैं।',
    pdfUrl: null,
    status: 'PUBLISHED',
    heldBackReason: null,
    heldBackAction: null,
    journeyDates: { harvest: 'Rabi 2026', collected: '2026-11-11', checked: '2026-11-13', milled: '2026-11-21', packed: '2026-11-21', firstSold: '2026-11-23' },
  },
  {
    id: 'lr-chana-dal',
    batchCode: 'B2611-02',
    productSlug: 'chana-dal',
    productName: 'Chana dal',
    productNameHi: 'चना दाल',
    packSizeLabel: '1 kg',
    millingDate: '2026-11-20',
    sourcingDistrict: 'Garhwa',
    sourcingFpo: 'Garhwa Kisan Producer Company Ltd',
    labName: 'Eastern Food Testing Laboratory (NABL)',
    nablCertNo: 'TC-9412',
    nablScopeUrl: 'https://nabl-india.org',
    reportNumber: 'EFTL/2026/11/0819',
    sampleDrawnOn: '2026-11-21',
    reportIssuedOn: '2026-11-22',
    results: [
      { parameter: 'Moisture', parameterHi: 'नमी', method: 'IS 4333 (Pt 2)', result: '10.6%', fssaiLimit: 'Max 14.0%', passed: true },
      { parameter: 'Foreign matter', parameterHi: 'बाहरी कण', method: 'IS 4333 (Pt 1)', result: '0.12%', fssaiLimit: 'Max 1.0%', passed: true },
      { parameter: 'Khesari dal adulteration', parameterHi: 'खेसारी दाल मिलावट', method: 'AOAC / Visual', result: 'Absent', fssaiLimit: 'Absent', passed: true },
      { parameter: 'Added synthetic colour', parameterHi: 'कृत्रिम रंग', method: 'FSSAI Manual', result: 'Absent', fssaiLimit: 'Absent', passed: true },
      { parameter: 'Aflatoxin (B1+B2+G1+G2)', parameterHi: 'एफ्लाटॉक्सिन', method: 'LC-MS/MS', result: '2.1 µg/kg', fssaiLimit: 'Max 15 µg/kg', passed: true },
    ],
    summaryEn: 'Tested for moisture, foreign matter, khesari dal, synthetic colour, and aflatoxin; all five parameters are within FSSAI limits.',
    summaryHi: 'नमी, बाहरी कण, खेसारी मिलावट, कृत्रिम रंग और एफ्लाटॉक्सिन की जांच की गई; सभी मानक FSSAI सीमा में हैं।',
    pdfUrl: null,
    status: 'PUBLISHED',
    heldBackReason: null,
    heldBackAction: null,
    journeyDates: { harvest: 'Rabi 2026', collected: '2026-11-10', checked: '2026-11-12', milled: '2026-11-20', packed: '2026-11-20', firstSold: '2026-11-22' },
  },
  {
    id: 'lr-everyday-rice',
    batchCode: 'B2611-01',
    productSlug: 'everyday-rice',
    productName: 'Everyday rice',
    productNameHi: 'रोज़ाना चावल',
    packSizeLabel: '5 kg',
    millingDate: '2026-11-21',
    sourcingDistrict: 'Palamu',
    sourcingFpo: 'Palamu Agri Producer Company Ltd',
    labName: 'Eastern Food Testing Laboratory (NABL)',
    nablCertNo: 'TC-9412',
    nablScopeUrl: 'https://nabl-india.org',
    reportNumber: 'EFTL/2026/11/0805',
    sampleDrawnOn: '2026-11-21',
    reportIssuedOn: '2026-11-23',
    results: [
      { parameter: 'Moisture', parameterHi: 'नमी', method: 'IS 4333 (Pt 2)', result: '12.1%', fssaiLimit: 'Max 14.0%', passed: true },
      { parameter: 'Broken grains', parameterHi: 'टूटे दाने', method: 'IS 4333 (Pt 1)', result: '3.4%', fssaiLimit: 'Max 10.0%', passed: true },
      { parameter: 'Foreign matter', parameterHi: 'बाहरी कण', method: 'IS 4333 (Pt 1)', result: '0.05%', fssaiLimit: 'Max 0.5%', passed: true },
      { parameter: 'Pesticide residue screen', parameterHi: 'कीटनाशक अवशेष', method: 'LC-MS/MS', result: 'Below LOQ', fssaiLimit: 'FSSAI MRL', passed: true },
    ],
    summaryEn: 'Tested for moisture, broken grains, foreign matter, and pesticide residues; all four parameters are within FSSAI limits.',
    summaryHi: 'नमी, टूटे दाने, बाहरी कण और कीटनाशक अवशेष की जांच की गई; सभी चार मानक FSSAI सीमा में हैं।',
    pdfUrl: null,
    status: 'PUBLISHED',
    heldBackReason: null,
    heldBackAction: null,
    journeyDates: { harvest: 'Kharif 2026', collected: '2026-11-14', checked: '2026-11-16', milled: '2026-11-21', packed: '2026-11-21', firstSold: '2026-11-23' },
  },
  {
    id: 'lr-makhana-pass',
    batchCode: 'B2611-04',
    productSlug: 'makhana',
    productName: GI_AUTHORISED ? 'Mithila makhana' : 'Makhana',
    productNameHi: 'मखाना',
    packSizeLabel: '200 g',
    millingDate: '2026-11-23',
    sourcingDistrict: 'Darbhanga',
    sourcingFpo: 'Darbhanga Makhana Producer Company',
    labName: 'Eastern Food Testing Laboratory (NABL)',
    nablCertNo: 'TC-9412',
    nablScopeUrl: 'https://nabl-india.org',
    reportNumber: 'EFTL/2026/11/0860',
    sampleDrawnOn: '2026-11-23',
    reportIssuedOn: '2026-11-24',
    results: [
      { parameter: 'Moisture', parameterHi: 'नमी', method: 'IS 4333 (Pt 2)', result: '8.9%', fssaiLimit: 'Max 11.5%', passed: true },
      { parameter: 'Sulphur dioxide', parameterHi: 'सल्फर डाइऑक्साइड', method: 'Monier-Williams', result: 'Not detected', fssaiLimit: 'Absent', passed: true },
      { parameter: 'Aflatoxin', parameterHi: 'एफ्लाटॉक्सिन', method: 'LC-MS/MS', result: '1.1 µg/kg', fssaiLimit: 'Max 15 µg/kg', passed: true },
      { parameter: 'Total plate count', parameterHi: 'कुल जीवाणु संख्या', method: 'IS 5402', result: '420 cfu/g', fssaiLimit: 'Max 10,000 cfu/g', passed: true },
    ],
    summaryEn: 'Tested for moisture, sulphur dioxide, aflatoxin, and microbiological count; all four parameters are within FSSAI limits.',
    summaryHi: 'नमी, सल्फर डाइऑक्साइड, एफ्लाटॉक्सिन और सूक्ष्मजीव जांच की गई; सभी चार मानक FSSAI सीमा के भीतर हैं।',
    pdfUrl: null,
    status: 'PUBLISHED',
    heldBackReason: null,
    heldBackAction: null,
    journeyDates: { harvest: 'Post-monsoon 2026', collected: '2026-11-18', checked: '2026-11-19', milled: '2026-11-23', packed: '2026-11-23', firstSold: '2026-11-24' },
  },
  {
    id: 'lr-makhana-held',
    batchCode: 'B2610-14',
    productSlug: 'makhana',
    productName: GI_AUTHORISED ? 'Mithila makhana' : 'Makhana',
    productNameHi: 'मखाना',
    packSizeLabel: '200 g',
    millingDate: '2026-11-01',
    sourcingDistrict: 'Darbhanga',
    sourcingFpo: 'Darbhanga Makhana Producer Company',
    labName: 'Eastern Food Testing Laboratory (NABL)',
    nablCertNo: 'TC-9412',
    nablScopeUrl: 'https://nabl-india.org',
    reportNumber: 'EFTL/2026/10/0711',
    sampleDrawnOn: '2026-11-02',
    reportIssuedOn: '2026-11-03',
    results: [
      { parameter: 'Moisture', parameterHi: 'नमी', method: 'IS 4333 (Pt 2)', result: '13.8%', fssaiLimit: 'Max 11.5%', passed: false },
      { parameter: 'Sulphur dioxide', parameterHi: 'सल्फर डाइऑक्साइड', method: 'Monier-Williams', result: 'Not detected', fssaiLimit: 'Absent', passed: true },
      { parameter: 'Aflatoxin', parameterHi: 'एफ्लाटॉक्सिन', method: 'LC-MS/MS', result: '1.4 µg/kg', fssaiLimit: 'Max 15 µg/kg', passed: true },
    ],
    summaryEn: 'Moisture measured 13.8%, above our 11.5% dry-storage target. This batch was not sold.',
    summaryHi: 'नमी 13.8% पाई गई जो 11.5% की सीमा से अधिक थी। यह बैच नहीं बेचा गया।',
    pdfUrl: null,
    status: 'HELD_BACK',
    heldBackReason: 'Moisture exceeded 11.5% after humid transit.',
    heldBackAction: 'This batch was not sold. Returned to the Darbhanga grading room for re-drying and re-tested under batch B2611-04.',
    journeyDates: { harvest: 'Post-monsoon 2026', collected: '2026-10-27', checked: '2026-10-28', milled: '2026-11-01', packed: '2026-11-01', firstSold: null },
  },
];

/** All 16 numbered pack details from Section 7 of the specification. */
export interface PackCallout {
  num: number;
  side: 'front' | 'back';
  xPct: number;
  yPct: number;
  titleEn: string;
  titleHi: string;
  noteEn: string;
  noteHi: string;
}

export const PACK_CALLOUTS: PackCallout[] = [
  { num: 1, side: 'front', xPct: 85, yPct: 38, titleEn: 'Milling / popping date, printed largest', titleHi: 'पिसाई / तैयार होने की तारीख, सबसे बड़ी', noteEn: 'The day this batch was milled or popped; printed inside the scalloped red-and-gold rosette seal so age is never hidden.', noteHi: 'जिस दिन यह बैच कूटा, पीसा या तैयार किया गया; सुनहरी-लाल मुहर में सबसे प्रमुखता से छपा ताकि ताज़गी की जांच आसान हो।' },
  { num: 2, side: 'back', xPct: 88, yPct: 33, titleEn: 'Batch code and QR code', titleHi: 'बैच कोड और क्यूआर कोड', noteEn: 'Scan the back QR code to open this batch’s lab report and field-to-pack dates on /tests; batch code is printed below.', noteHi: 'स्कैन करके /tests पर इस बैच की लैब रिपोर्ट और खेत से पैक तक की तारीखें देखें; नीचे बैच कोड भी दर्ज है।' },
  { num: 3, side: 'front', xPct: 22, yPct: 26, titleEn: 'Product name in Hindi and English', titleHi: 'हिंदी और अंग्रेज़ी में उत्पाद का नाम', noteEn: 'What is inside, in English and Hindi, along with a plain one-line description.', noteHi: 'पैकेट के अंदर क्या है, अंग्रेज़ी और हिंदी में नाम व एक पंक्ति का स्पष्ट विवरण।' },
  { num: 4, side: 'front', xPct: 16, yPct: 92, titleEn: 'Net quantity', titleHi: 'शुद्ध वज़न', noteEn: 'Exact weight when packed, printed on the front spec bar and back legal panel per Legal Metrology rules.', noteHi: 'पैकिंग के समय का सटीक वज़न, आगे की पट्टी और पीछे कानूनी बॉक्स दोनों पर विधिक माप विज्ञान नियमों के अनुसार।' },
  { num: 5, side: 'back', xPct: 48, yPct: 69, titleEn: 'MRP, inclusive of all taxes', titleHi: 'अधिकतम खुदरा मूल्य (सभी कर सहित)', noteEn: 'The maximum retail price and unit sale price; never sold above this anywhere.', noteHi: 'सभी करों सहित अधिकतम मूल्य और इकाई बिक्री मूल्य; कहीं भी इससे ज़्यादा पर नहीं बेचा जा सकता।' },
  { num: 6, side: 'back', xPct: 68, yPct: 73.5, titleEn: 'Best before', titleHi: 'उपयोग की सर्वोत्तम अवधि', noteEn: 'Calculated from the milling/popping date and each staple’s tested shelf life.', noteHi: 'पिसाई या तैयार होने की तारीख और अनाज की जांची गई शेल्फ लाइफ के आधार पर तय।' },
  { num: 7, side: 'back', xPct: 89, yPct: 73, titleEn: 'FSSAI logo and licence number', titleHi: 'FSSAI लोगो और लाइसेंस नंबर', noteEn: 'Identifies the licensed food business unit that processed and packed the pouch.', noteHi: 'उस लाइसेंस प्राप्त इकाई की पहचान जिसने इस बैच की प्रोसेसिंग और पैकिंग की।' },
  { num: 8, side: 'back', xPct: 10, yPct: 77, titleEn: 'Packer name and address', titleHi: 'पैकर का नाम और पता', noteEn: 'Agahani’s legal name and full address of the packing and marketing units.', noteHi: 'अगहनी का कानूनी नाम और पैकिंग व मार्केटिंग इकाई का पूरा पता।' },
  { num: 9, side: 'back', xPct: 10, yPct: 84, titleEn: 'Customer care phone and email', titleHi: 'ग्राहक सेवा फ़ोन और ईमेल', noteEn: 'Direct WhatsApp/phone and email printed on every pouch if anything looks off.', noteHi: 'किसी भी शिकायत या सवाल के लिए सीधा व्हाट्सऐप/फ़ोन और ईमेल संपर्क।' },
  { num: 10, side: 'back', xPct: 10, yPct: 66.5, titleEn: 'Ingredients', titleHi: 'सामग्री', noteEn: 'For single-ingredient staples, just that grain, pulse or fox nut — zero fillers or polish.', noteHi: 'एकल-सामग्री अनाज के लिए केवल वही अनाज, दाल या मखाना — कोई मिलावट या पॉलिश नहीं।' },
  { num: 11, side: 'back', xPct: 88, yPct: 44.5, titleEn: 'Nutrition per 100 g', titleHi: 'प्रति 100 ग्राम पोषण जानकारी', noteEn: 'Energy, protein, carbohydrate, fibre, fat and sodium per 100 g and per serve as required by FSSAI.', noteHi: 'FSSAI लेबलिंग नियमों के अनुसार प्रति 100 ग्राम और प्रति सर्विंग ऊर्जा, प्रोटीन, कार्बोहाइड्रेट और वसा का विवरण।' },
  { num: 12, side: 'front', xPct: 88, yPct: 22.5, titleEn: 'Green veg symbol', titleHi: 'हरा शाकाहारी चिह्न', noteEn: 'Mandatory vegetarian food mark on both the front panel and the back legal block.', noteHi: 'आगे के हिस्से और पीछे कानूनी बॉक्स दोनों पर अनिवार्य शाकाहारी चिह्न।' },
  { num: 13, side: 'back', xPct: 36, yPct: 87, titleEn: 'Storage instructions', titleHi: 'भंडारण निर्देश', noteEn: 'Store airtight, cool and dry; how to keep pantry pests out without chemicals.', noteHi: 'हवाबंद, ठंडी और सूखी जगह रखें; बिना रसायन के कीड़ों से बचाव की विधि।' },
  { num: 14, side: 'front', xPct: 23.5, yPct: 82.5, titleEn: 'Sourcing district', titleHi: 'स्रोत जिला', noteEn: 'The district in Bihar or Jharkhand where this batch was grown, alongside the FPO credit on the back.', noteHi: 'बिहार या झारखंड का वह जिला जहाँ यह बैच उगाया गया, और पीछे एफपीओ का नाम।' },
  { num: 15, side: 'front', xPct: 16.5, yPct: 40, titleEn: 'GI mark (when authorised)', titleHi: 'जीआई चिह्न (पंजीकरण के बाद)', noteEn: 'Displayed only on Katarni rice and Mithila makhana after GI Authorised User registration.', noteHi: 'केवल जीआई अधिकृत उपयोगकर्ता पंजीकरण के बाद कतरनी चावल और मखाना पर।' },
  { num: 16, side: 'back', xPct: 58, yPct: 92.8, titleEn: 'Pack material & disposal', titleHi: 'पैकेट सामग्री और निपटान', noteEn: 'EPR registration and plastic category printed in the footer alongside the GS1 barcode.', noteHi: 'पैकेट के निचले हिस्से में GS1 बारकोड के साथ EPR पंजीकरण और प्लास्टिक श्रेणी की स्पष्ट जानकारी।' },
];

export const FIELD_TO_PACK_STEPS = [
  { step: 1, titleEn: 'Harvest', titleHi: 'फसल कटाई', descEn: 'Partner farmer field in Garhwa, Palamu, Bhagalpur or Mithila, recorded with season.', descHi: 'गढ़वा, पलामू, भागलपुर या मिथिला में किसान के खेत से कटाई, मौसम दर्ज।' },
  { step: 2, titleEn: 'Collection', titleHi: 'एफपीओ संग्रह', descEn: 'FPO collection counter: electronic weighing and printed price slip.', descHi: 'एफपीओ संग्रह केंद्र पर इलेक्ट्रॉनिक तौल और पक्की कीमत की पर्ची।' },
  { step: 3, titleEn: 'Quality check', titleHi: 'गुणवत्ता जांच', descEn: 'Moisture meter and grain sieve check before a lot enters storage.', descHi: 'भंडारण से पहले नमी मीटर और छलनी से अनाज की जांच।' },
  { step: 4, titleEn: 'Milling', titleHi: 'छोटी खेप में पिसाई', descEn: 'Small-batch milling, with the milling date applied directly to the batch ledger.', descHi: 'छोटी खेप में कुटाई-पिसाई और बैच रजिस्टर में पिसाई की तारीख दर्ज।' },
  { step: 5, titleEn: 'Packing', titleHi: 'पैकिंग और कोड', descEn: 'Pouches filled, sealed, date-stamped and assigned a traceable QR code.', descHi: 'पाउच की भराई, सीलिंग, तारीख मुहर और क्यूआर बैच कोड।' },
  { step: 6, titleEn: 'To you', titleHi: 'आपके घर तक', descEn: 'Kadma store shelf and fixed-day Jamshedpur doorstep delivery.', descHi: 'कदमा स्टोर शेल्फ और तय दिनों पर जमशेदपुर में घर तक डिलीवरी।' },
];

export interface GalleryPhoto {
  id: string;
  theme: 'mithila' | 'fields' | 'mill' | 'store' | 'kitchen' | 'festivals';
  src: string;
  aspect: 'aspect-[4/3]' | 'aspect-[3/4]' | 'aspect-square';
  titleEn: string;
  titleHi: string;
  creditEn: string;
  creditHi: string;
  whereWhen: string;
  recipeSlug?: string;
}

export const GALLERY_PHOTOS: GalleryPhoto[] = [
  {
    id: 'gal-mithila',
    theme: 'mithila',
    src: '/images/mithila-art-panel.jpg',
    aspect: 'aspect-square',
    titleEn: 'Auspicious fish and paddy motif panel in indigo, haldi and sindoor pigments',
    titleHi: 'नील, हल्दी और सिंदूर रंगों में मछली और धान की मिथिला पेंटिंग',
    creditEn: 'Mithila motif study for Agahani',
    creditHi: 'अगहनी के लिए मिथिला कला अध्ययन',
    whereWhen: 'Madhubani style · Nov 2026',
  },
  {
    id: 'gal-harvest',
    theme: 'fields',
    src: '/images/hero-farmer-field.jpg',
    aspect: 'aspect-[4/3]',
    titleEn: 'Winnowing kharif paddy on the earthen threshing floor at golden hour',
    titleHi: 'खलिहान में सूप से खरीफ धान ओसाते हुए',
    creditEn: 'Field study · Jharkhand',
    creditHi: 'खेत दस्तावेज़ · झारखंड',
    whereWhen: 'Palamu plateau · Nov 2026',
  },
  {
    id: 'gal-store',
    theme: 'store',
    src: '/images/kadma-store.jpg',
    aspect: 'aspect-[4/3]',
    titleEn: 'Kadma Market Road counter with burlap grain trays and packed pouches',
    titleHi: 'कदमा मार्केट रोड स्टोर का काउंटर और अनाज के नमूने',
    creditEn: 'Kadma store · Jamshedpur',
    creditHi: 'कदमा स्टोर · जमशेदपुर',
    whereWhen: 'Kadma, Jamshedpur · Nov 2026',
  },
  {
    id: 'gal-litti',
    theme: 'kitchen',
    src: '/images/kitchen-litti-sattu.jpg',
    aspect: 'aspect-[4/3]',
    titleEn: 'Baked litti-chokha with spiced sattu sherbet in steel glass',
    titleHi: 'भुना लिट्टी-चोखा और स्टील गिलास में ठंडा सत्तू शरबत',
    creditEn: 'Agahani Kitchen · Jamshedpur',
    creditHi: 'अगहनी रसोई · जमशेदपुर',
    whereWhen: 'Sonari home kitchen · Nov 2026',
    recipeSlug: 'litti-chokha',
  },
  {
    id: 'gal-kheer',
    theme: 'festivals',
    src: '/images/kitchen-kheer-makhana.jpg',
    aspect: 'aspect-[4/3]',
    titleEn: 'Short-grain rice kheer topped with roasted makhana and besan laddoo',
    titleHi: 'भुने मखाने वाली चावल की खीर और बेसन के लड्डू',
    creditEn: 'Agahani Kitchen · Jamshedpur',
    creditHi: 'अगहनी रसोई · जमशेदपुर',
    whereWhen: 'Harvest gathering · Nov 2026',
    recipeSlug: 'katarni-kheer',
  },
  {
    id: 'gal-makhana-pond',
    theme: 'fields',
    src: '/images/farmer-kavita.jpg',
    aspect: 'aspect-[3/4]',
    titleEn: 'Popped 5-suta makhana gathered beside the pond in Benipur',
    titleHi: 'बेनीपुर में तालाब किनारे 5-सुता मखाने की छंटाई',
    creditEn: 'Darbhanga grower portrait',
    creditHi: 'दरभंगा किसान चित्र',
    whereWhen: 'Benipur, Darbhanga · Nov 2026',
  },
  {
    id: 'gal-sattu-katori',
    theme: 'mill',
    src: '/images/katori-sattu.jpg',
    aspect: 'aspect-[4/3]',
    titleEn: 'Freshly stone-ground roasted chana sattu from batch B2611-03',
    titleHi: 'बैच B2611-03 का ताज़ा पिसा भुना चना सत्तू',
    creditEn: 'Mill inspection · Medininagar',
    creditHi: 'मिल जांच · मेदिनीनगर',
    whereWhen: 'Batch B2611-03 · Nov 2026',
  },
  {
    id: 'gal-chana-dal',
    theme: 'mill',
    src: '/images/katori-chana-dal.jpg',
    aspect: 'aspect-[4/3]',
    titleEn: 'Unpolished desi chana dal inspected in a steel katori before packing',
    titleHi: 'पैकिंग से पहले स्टील की कटोरी में बिना पॉलिश देसी चना दाल',
    creditEn: 'Quality check · Garhwa lot',
    creditHi: 'गुणवत्ता जांच · गढ़वा लॉट',
    whereWhen: 'Batch B2611-02 · Nov 2026',
  },
  {
    id: 'gal-sunita',
    theme: 'fields',
    src: '/images/farmer-sunita.jpg',
    aspect: 'aspect-[3/4]',
    titleEn: 'Rabi desi chana plots in Meral block, Garhwa',
    titleHi: 'मेराल प्रखंड, गढ़वा में रबी देसी चने का खेत',
    creditEn: 'Garhwa grower portrait',
    creditHi: 'गढ़वा किसान चित्र',
    whereWhen: 'Meral, Garhwa · 2026',
  },
];

export interface RecipeItem {
  slug: string;
  titleEn: string;
  titleHi: string;
  prepMinutes: number;
  servings: number;
  productSlug: PublicProductSlug;
  productLabelEn: string;
  productLabelHi: string;
  summaryEn: string;
  summaryHi: string;
  image: string;
  ingredientsEn: string[];
  ingredientsHi: string[];
  stepsEn: string[];
  stepsHi: string[];
}

export const RECIPES: RecipeItem[] = [
  {
    slug: 'litti-chokha',
    titleEn: 'Sattu litti and smoky chokha',
    titleHi: 'सत्तू की लिट्टी और चोखा',
    prepMinutes: 45,
    servings: 4,
    productSlug: 'sattu',
    productLabelEn: 'Agahani Sattu (500 g)',
    productLabelHi: 'अगहनी सत्तू (500 ग्राम)',
    summaryEn: 'Crisp whole-wheat shells stuffed with spiced roasted chana sattu, mustard oil, ajwain and pickle masala.',
    summaryHi: 'अजवाइन, सरसों तेल और अचार मसाले के साथ भुने सत्तू भरी गरमागरम लिट्टी।',
    image: '/images/kitchen-litti-sattu.jpg',
    ingredientsEn: [
      '1.5 cups Agahani Sattu',
      '2 cups whole wheat flour + 1 tbsp ghee',
      '2 tbsp mustard oil, 1 tsp ajwain, 1 tsp kalonji',
      'Finely chopped ginger, garlic, green chilli, coriander',
      '1 tbsp mango pickle oil and masala, lemon juice, salt',
    ],
    ingredientsHi: [
      '1.5 कप अगहनी सत्तू',
      '2 कप गेहूं का आटा + 1 बड़ा चम्मच घी',
      '2 बड़े चम्मच सरसों तेल, 1 छोटा चम्मच अजवाइन, कलौंजी',
      'बारीक कटा अदरक, लहसुन, हरी मिर्च, हरा धनिया',
      '1 बड़ा चम्मच आम के अचार का मसाला, नींबू का रस, नमक',
    ],
    stepsEn: [
      'Knead a firm wheat dough with ghee and a pinch of salt; rest 20 minutes.',
      'Rub Agahani Sattu with mustard oil, ajwain, kalonji, aromatics, pickle masala, lemon juice and 2 tbsp water until crumbly.',
      'Divide dough into palm-sized balls, hollow each into a cup, pack 1.5 tbsp sattu filling, and seal tight.',
      'Bake over charcoal, an appe pan, or at 200 °C for 25 minutes turning until golden-brown and cracked; dip in warm ghee and serve with brinjal-tomato chokha.',
    ],
    stepsHi: [
      'घी और थोड़ा नमक डालकर सख्त आटा गूंथ लें और 20 मिनट ढक कर रखें।',
      'अगहनी सत्तू में सरसों तेल, अजवाइन, कलौंजी, अदरक-लहसुन, अचार मसाला, नींबू और 2 चम्मच पानी मिलाकर भरभरा मिश्रण बनाएं।',
      'आटे की लोई बनाकर कटोरी जैसा आकार दें, 1.5 चम्मच सत्तू भरकर अच्छी तरह बंद करें।',
      'कोयले, अप्पे पैन या ओवन (200 °C) में सुनहरा होने तक सेकें, गरम घी में डुबोकर बैंगन-टमाटर के चोखे के साथ परोसें।',
    ],
  },
  {
    slug: 'sattu-sherbet',
    titleEn: 'Chilled spiced sattu sherbet',
    titleHi: 'ठंडा नमकीन सत्तू शरबत',
    prepMinutes: 5,
    servings: 2,
    productSlug: 'sattu',
    productLabelEn: 'Agahani Sattu (500 g)',
    productLabelHi: 'अगहनी सत्तू (500 ग्राम)',
    summaryEn: 'A classic five-minute summer drink whisked smooth with roasted cumin, black salt, mint and lemon.',
    summaryHi: 'भुना जीरा, काला नमक, पुदीना और नींबू के साथ 5 मिनट में बनने वाला पारंपरिक पेय।',
    image: '/images/katori-sattu.jpg',
    ingredientsEn: [
      '4 tbsp Agahani Sattu',
      '400 ml chilled water',
      '1/2 tsp roasted cumin powder, 1/2 tsp black salt',
      '1 tbsp finely chopped onion & mint leaves, juice of 1 lemon',
    ],
    ingredientsHi: [
      '4 बड़े चम्मच अगहनी सत्तू',
      '400 मिली ठंडा पानी',
      '1/2 छोटा चम्मच भुना जीरा, 1/2 छोटा चम्मच काला नमक',
      'बारीक कटा प्याज़, पुदीना और 1 नींबू का रस',
    ],
    stepsEn: [
      'Whisk Agahani Sattu with 100 ml water first so no lumps remain.',
      'Top up with remaining chilled water, roasted cumin, black salt, and lemon juice.',
      'Stir in chopped mint and onion right before serving in a steel tumbler.',
    ],
    stepsHi: [
      'पहले 100 मिली पानी में अगहनी सत्तू को फेंट लें ताकि गुठलियां न रहें।',
      'बाकी ठंडा पानी, भुना जीरा, काला नमक और नींबू का रस मिलाएं।',
      'पुदीना और बारीक कटा प्याज़ डालकर तुरंत परोसें।',
    ],
  },
  {
    slug: 'katarni-kheer',
    titleEn: 'Aromatic rice and makhana kheer',
    titleHi: 'सुगंधित चावल और मखाने की खीर',
    prepMinutes: 40,
    servings: 5,
    productSlug: 'katarni-rice',
    productLabelEn: GI_AUTHORISED ? 'Katarni rice (1 kg)' : 'Aromatic short-grain rice (1 kg)',
    productLabelHi: GI_AUTHORISED ? 'कतरनी चावल (1 किग्रा)' : 'सुगंधित छोटा चावल (1 किग्रा)',
    summaryEn: 'Slow-simmered short-grain rice in full-cream milk finished with ghee-toasted makhana and green cardamom.',
    summaryHi: 'धीमी आंच पर दूध में पके सुगंधित चावल, घी में भुना मखाना और हरी इलायची की पारंपरिक खीर।',
    image: '/images/kitchen-kheer-makhana.jpg',
    ingredientsEn: [
      '1/3 cup Agahani aromatic short-grain rice, rinsed and soaked 20 mins',
      '1 litre full-cream milk',
      '1/2 cup Agahani Makhana, halved and toasted in 1 tsp ghee',
      '1/3 cup sugar or jaggery, 4 crushed green cardamom pods',
    ],
    ingredientsHi: [
      '1/3 कप अगहनी सुगंधित चावल (20 मिनट भिगोया हुआ)',
      '1 लीटर फुल-क्रीम दूध',
      '1/2 कप अगहनी मखाना (घी में भुना हुआ)',
      '1/3 कप चीनी या गुड़, 4 कुटी हरी इलायची',
    ],
    stepsEn: [
      'Bring milk to a gentle boil in a heavy-bottomed kadhai and stir in soaked rice.',
      'Simmer on low heat for 25–30 minutes, stirring the bottom regularly until grains soften and milk thickens.',
      'Fold in toasted makhana, cardamom, and sweetener; cook 5 more minutes and serve warm or chilled.',
    ],
    stepsHi: [
      'भारी कड़ाही में दूध उबालें और भीगा हुआ चावल डालें।',
      'धीमी आंच पर 25–30 मिनट लगातार चलाते हुए पकाएं जब तक चावल नरम और दूध गाढ़ा न हो जाए।',
      'घी में भुने मखाने, इलायची और चीनी/गुड़ मिलाकर 5 मिनट और पकाएं।',
    ],
  },
  {
    slug: 'besan-laddoo',
    titleEn: 'Ghee-roasted desi chana besan laddoo',
    titleHi: 'देसी चना बेसन के लड्डू',
    prepMinutes: 35,
    servings: 12,
    productSlug: 'besan',
    productLabelEn: 'Agahani Besan (500 g)',
    productLabelHi: 'अगहनी बेसन (500 ग्राम)',
    summaryEn: 'Deeply nutty, slow-roasted desi chana besan bound with warm cow ghee and bura sugar.',
    summaryHi: 'धीमी आंच पर घी में भुने देसी चने के बेसन और बूरा से बने दानेदार लड्डू।',
    image: '/images/katori-besan.jpg',
    ingredientsEn: [
      '2 cups Agahani Besan',
      '1/2 cup ghee',
      '3/4 cup bura or powdered sugar',
      '1/2 tsp cardamom powder, chopped almonds or melon seeds',
    ],
    ingredientsHi: [
      '2 कप अगहनी बेसन',
      '1/2 कप देसी घी',
      '3/4 कप बूरा या पिसी चीनी',
      '1/2 छोटा चम्मच इलायची पाउडर, कटे मेवे',
    ],
    stepsEn: [
      'Melt ghee on low heat and roast Agahani Besan for 18–22 minutes, stirring continuously until fragrant and deep golden.',
      'Sprinkle 1 tbsp water on the hot mixture to create a coarse, grainy texture; cook 2 minutes until moisture evaporates.',
      'Cool until warm to the touch, mix in bura, cardamom and nuts, and roll firmly into 12 laddoos.',
    ],
    stepsHi: [
      'धीमी आंच पर घी में अगहनी बेसन को 18–22 मिनट लगातार चलाते हुए सुनहरा और खुशबूदार होने तक भूनें।',
      'हल्का दानेदार बनाने के लिए 1 चम्मच पानी के छींटे दें और 2 मिनट चलाएं।',
      'गुनगुना होने पर बूरा, इलायची और मेवे मिलाकर लड्डू बांध लें।',
    ],
  },
];
