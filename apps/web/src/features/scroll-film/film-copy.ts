import type { BiText } from '@/core/i18n/locale-provider';

/**
 * Every fixed line of text in the film, English and Hindi. Prices, names, counts and lab values are
 * not here: they come from site data through film-data.ts.
 */
export const COPY = {
  manifesto: {
    en: 'Grown by people you can name. Milled on a date you can read.',
    hi: 'जिन किसानों ने उगाया, उनका नाम जानिए। जिस दिन पिसा, वह तारीख पढ़िए।',
  },
  cue: { en: 'Scroll to follow your packs', hi: 'स्क्रॉल करके सफ़र देखें' },
  skip: { en: 'Skip the film', hi: 'फ़िल्म छोड़ें' },
  railLabel: { en: 'Journey of your packs', hi: 'आपके पैकेट का सफ़र' },
  sample: { en: 'Sample data', hi: 'नमूना डेटा' },
  toConfirm: { en: 'To confirm', hi: 'पुष्टि बाकी' },

  districts: { en: 'districts', hi: 'जिले' },
  farmers: { en: 'partner farmers', hi: 'साझेदार किसान' },
  villages: { en: 'villages', hi: 'गांव' },

  tickerTitle: { en: 'How each lot is paid for', hi: 'हर खेप का दाम कैसे तय होता है' },
  ticker1: { en: 'Gross weight', hi: 'कुल वज़न' },
  ticker2: {
    en: 'Cut only for moisture above 12% and foreign matter above 1% (max 40%)',
    hi: 'कटौती केवल 12% से ज़्यादा नमी और 1% से ज़्यादा बाहरी कण पर (अधिकतम 40%)',
  },
  ticker3: { en: 'Mandi modal price + Agahani premium', hi: 'मंडी का मॉडल भाव + अगहनी प्रीमियम' },
  share: { en: 'of every ₹100 goes to the farmer.', hi: 'हर ₹100 में से किसान को।' },

  mill: { en: 'The mill', hi: 'मिल' },

  intakeTitle: { en: 'Intake gate', hi: 'प्रवेश जांच' },
  intake: {
    en: 'Moisture ≤12% · foreign matter ≤1% · no live infestation',
    hi: 'नमी ≤12% · बाहरी कण ≤1% · जीवित कीड़े नहीं',
  },
  sieveTitle: { en: 'After the sieves', hi: 'छलनी के बाद' },
  foreignMatter: { en: 'Foreign matter', hi: 'बाहरी कण' },
  khesari: { en: 'khesari', hi: 'खेसारी' },
  chipRice: { en: 'Rice huller', hi: 'चावल हलर' },
  chipDal: { en: 'Dal splitter', hi: 'दाल मशीन' },
  chipBesan: { en: 'Stone chakki, besan', hi: 'पत्थर की चक्की, बेसन' },
  chipSattu: { en: 'Iron roaster, sattu', hi: 'लोहे की भट्टी, सत्तू' },
  chipMakhana: { en: 'Suta sieves, makhana', hi: 'सुता छलनी, मखाना' },
  dalSpec: {
    en: 'No oil or water polish · no synthetic colour',
    hi: 'तेल या पानी की पॉलिश नहीं · कृत्रिम रंग नहीं',
  },
  besanSpec: { en: 'Stone-milled from whole desi chana', hi: 'साबुत देसी चने से पत्थर पर पिसा' },
  sattuSpec: {
    en: 'Slow-roasted · every batch lab-tested',
    hi: 'धीमी आंच पर भुना · हर बैच की लैब जांच',
  },
  makhanaSpec: { en: '5-suta+ graded · unbleached', hi: '5-सुता+ ग्रेड · बिना ब्लीच' },

  mrpNote: { en: 'incl. of all taxes', hi: 'सभी कर सहित' },
  milled: { en: 'Milled', hi: 'पिसाई' },
  popped: { en: 'Popped', hi: 'तैयार' },
  dateOnPack: { en: 'Date on the pack', hi: 'तारीख पैकेट पर' },
  newReviews: { en: 'New · reviews open', hi: 'नया · समीक्षा खुली है' },

  labTitle: {
    en: 'Tested by NABL labs. Published, pass or fail.',
    hi: 'NABL लैब में जांच। पास हो या फेल, रिपोर्ट सबके सामने।',
  },
  limit: { en: 'limit', hi: 'सीमा' },
  pass: { en: 'PASS', hi: 'पास' },
  seeReport: { en: 'See the full report', hi: 'पूरी रिपोर्ट देखें' },
  heldTitle: { en: 'Held back · not sold', hi: 'रोका गया · बेचा नहीं गया' },
  heldEarlier: { en: 'An earlier batch', hi: 'पहले का एक बैच' },
  heldAgainst: { en: 'against a target of', hi: 'जबकि सीमा' },
  retested: { en: 'Re-dried and re-tested as', hi: 'दोबारा सुखाकर फिर जांच, नया बैच' },
  nutritionTitle: { en: 'Makhana, per 100 g', hi: 'मखाना, प्रति 100 ग्राम' },
  nutritionSource: { en: 'As printed on the back of the pack', hi: 'जैसा पैकेट के पीछे छपा है' },

  sealed: {
    en: 'Sealed when packed. Dated when milled.',
    hi: 'पैक होते ही सील, पिसाई की तारीख के साथ।',
  },
  artist: {
    en: 'Border by [artist name], [village], Madhubani',
    hi: 'बॉर्डर: [कलाकार का नाम], [गांव], मधुबनी',
  },

  frontTitle: { en: 'Front of the pack', hi: 'पैकेट का आगे का हिस्सा' },
  backTitle: { en: 'Back of the pack', hi: 'पैकेट का पीछे का हिस्सा' },
  peopleTitle: { en: 'The people behind this pack', hi: 'इस पैक के पीछे के लोग' },
  people1: { en: 'Makhana from Darbhanga FPO, Bihar', hi: 'दरभंगा मखाना एफपीओ, बिहार से संग्रह' },
  people2: {
    en: '5-suta sieve graded at the Darbhanga unit',
    hi: '5-सुता छलनी ग्रेडिंग, दरभंगा इकाई में',
  },
  people3: {
    en: 'Artwork in the Madhubani Mithila tradition',
    hi: 'मधुबनी की मिथिला लोक कला से सजी पैकिंग',
  },
  scanRow: {
    en: 'Scan the QR on any pack to see its batch.',
    hi: 'किसी भी पैकेट का क्यूआर स्कैन करें और उसका बैच देखें।',
  },

  hours: { en: 'Tue–Sun 9 am–8 pm', hi: 'मंगल–रवि, सुबह 9 से रात 8' },
  deliveryOn: { en: 'Delivery', hi: 'डिलीवरी' },
  deliveryIn: { en: 'in', hi: '·' },
  minOrder: { en: 'min', hi: 'न्यूनतम' },
  noFee: { en: 'no delivery fee', hi: 'डिलीवरी शुल्क नहीं' },
  fee: { en: 'delivery fee', hi: 'डिलीवरी शुल्क' },
  cutoff: { en: 'order by 8 pm the day before', hi: 'एक दिन पहले रात 8 बजे तक ऑर्डर करें' },
  delivered: { en: 'Delivered', hi: 'पहुंच गया' },
  orderLine: { en: 'Your order · 3 packs', hi: 'आपका ऑर्डर · 3 पैकेट' },

  endLine: {
    en: 'Join the Agahani family. Know who grew it. Know the day it was milled.',
    hi: 'अगहनी परिवार से जुड़िए। जानिए किसने उगाया, किस दिन पिसा।',
  },
  joinGroup: { en: 'Join the Agahani WhatsApp group', hi: 'अगहनी व्हाट्सऐप ग्रुप से जुड़ें' },
  checkPin: { en: 'Check your pincode', hi: 'अपना पिनकोड जांचें' },
  seeBatch: { en: 'See the lab report for your batch', hi: 'अपने बैच की लैब रिपोर्ट देखें' },
  replyFrom: { en: 'Reply from', hi: 'जवाब:' },
} satisfies Record<string, BiText>;

export type CopyKey = keyof typeof COPY;
