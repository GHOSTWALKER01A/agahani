/** All 16 numbered pack details and 6-step field-to-pack supply chain metadata. */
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
  {
    num: 1,
    side: 'front',
    xPct: 85,
    yPct: 38,
    titleEn: 'Milling / popping date, printed largest',
    titleHi: 'पिसाई / तैयार होने की तारीख, सबसे बड़ी',
    noteEn:
      'The day this batch was milled or popped; printed inside the scalloped red-and-gold rosette seal so age is never hidden.',
    noteHi:
      'जिस दिन यह बैच कूटा, पीसा या तैयार किया गया; सुनहरी-लाल मुहर में सबसे प्रमुखता से छपा ताकि ताज़गी की जांच आसान हो।',
  },
  {
    num: 2,
    side: 'back',
    xPct: 88,
    yPct: 33,
    titleEn: 'Batch code and QR code',
    titleHi: 'बैच कोड और क्यूआर कोड',
    noteEn:
      'Scan the back QR code to open this batch’s lab report and field-to-pack dates on /tests; batch code is printed below.',
    noteHi: 'स्कैन करके /tests पर इस बैच की लैब रिपोर्ट और खेत से पैक तक की तारीखें देखें; नीचे बैच कोड भी दर्ज है।',
  },
  {
    num: 3,
    side: 'front',
    xPct: 22,
    yPct: 26,
    titleEn: 'Product name in Hindi and English',
    titleHi: 'हिंदी और अंग्रेज़ी में उत्पाद का नाम',
    noteEn: 'What is inside, in English and Hindi, along with a plain one-line description.',
    noteHi: 'पैकेट के अंदर क्या है, अंग्रेज़ी और हिंदी में नाम व एक पंक्ति का स्पष्ट विवरण।',
  },
  {
    num: 4,
    side: 'front',
    xPct: 16,
    yPct: 92,
    titleEn: 'Net quantity',
    titleHi: 'शुद्ध वज़न',
    noteEn:
      'Exact weight when packed, printed on the front spec bar and back legal panel per Legal Metrology rules.',
    noteHi:
      'पैकिंग के समय का सटीक वज़न, आगे की पट्टी और पीछे कानूनी बॉक्स दोनों पर विधिक माप विज्ञान नियमों के अनुसार।',
  },
  {
    num: 5,
    side: 'back',
    xPct: 48,
    yPct: 69,
    titleEn: 'MRP, inclusive of all taxes',
    titleHi: 'अधिकतम खुदरा मूल्य (सभी कर सहित)',
    noteEn: 'The maximum retail price and unit sale price; never sold above this anywhere.',
    noteHi: 'सभी करों सहित अधिकतम मूल्य और इकाई बिक्री मूल्य; कहीं भी इससे ज़्यादा पर नहीं बेचा जा सकता।',
  },
  {
    num: 6,
    side: 'back',
    xPct: 68,
    yPct: 73.5,
    titleEn: 'Best before',
    titleHi: 'उपयोग की सर्वोत्तम अवधि',
    noteEn: 'Calculated from the milling/popping date and each staple’s tested shelf life.',
    noteHi: 'पिसाई या तैयार होने की तारीख और अनाज की जांची गई शेल्फ लाइफ के आधार पर तय।',
  },
  {
    num: 7,
    side: 'back',
    xPct: 89,
    yPct: 73,
    titleEn: 'FSSAI logo and licence number',
    titleHi: 'FSSAI लोगो और लाइसेंस नंबर',
    noteEn: 'Identifies the licensed food business unit that processed and packed the pouch.',
    noteHi: 'उस लाइसेंस प्राप्त इकाई की पहचान जिसने इस बैच की प्रोसेसिंग और पैकिंग की।',
  },
  {
    num: 8,
    side: 'back',
    xPct: 10,
    yPct: 77,
    titleEn: 'Packer name and address',
    titleHi: 'पैकर का नाम और पता',
    noteEn: 'Agahani’s legal name and full address of the packing and marketing units.',
    noteHi: 'अगहनी का कानूनी नाम और पैकिंग व मार्केटिंग इकाई का पूरा पता।',
  },
  {
    num: 9,
    side: 'back',
    xPct: 10,
    yPct: 84,
    titleEn: 'Customer care phone and email',
    titleHi: 'ग्राहक सेवा फ़ोन और ईमेल',
    noteEn: 'Direct WhatsApp/phone and email printed on every pouch if anything looks off.',
    noteHi: 'किसी भी शिकायत या सवाल के लिए सीधा व्हाट्सऐप/फ़ोन और ईमेल संपर्क।',
  },
  {
    num: 10,
    side: 'back',
    xPct: 10,
    yPct: 66.5,
    titleEn: 'Ingredients',
    titleHi: 'सामग्री',
    noteEn:
      'For single-ingredient staples, just that grain, pulse or fox nut — zero fillers or polish.',
    noteHi: 'एकल-सामग्री अनाज के लिए केवल वही अनाज, दाल या मखाना — कोई मिलावट या पॉलिश नहीं।',
  },
  {
    num: 11,
    side: 'back',
    xPct: 88,
    yPct: 44.5,
    titleEn: 'Nutrition per 100 g',
    titleHi: 'प्रति 100 ग्राम पोषण जानकारी',
    noteEn:
      'Energy, protein, carbohydrate, fibre, fat and sodium per 100 g and per serve as required by FSSAI.',
    noteHi:
      'FSSAI लेबलिंग नियमों के अनुसार प्रति 100 ग्राम और प्रति सर्विंग ऊर्जा, प्रोटीन, कार्बोहाइड्रेट और वसा का विवरण।',
  },
  {
    num: 12,
    side: 'front',
    xPct: 88,
    yPct: 22.5,
    titleEn: 'Green veg symbol',
    titleHi: 'हरा शाकाहारी चिह्न',
    noteEn: 'Mandatory vegetarian food mark on both the front panel and the back legal block.',
    noteHi: 'आगे के हिस्से और पीछे कानूनी बॉक्स दोनों पर अनिवार्य शाकाहारी चिह्न।',
  },
  {
    num: 13,
    side: 'back',
    xPct: 36,
    yPct: 87,
    titleEn: 'Storage instructions',
    titleHi: 'भंडारण निर्देश',
    noteEn: 'Store airtight, cool and dry; how to keep pantry pests out without chemicals.',
    noteHi: 'हवाबंद, ठंडी और सूखी जगह रखें; बिना रसायन के कीड़ों से बचाव की विधि।',
  },
  {
    num: 14,
    side: 'front',
    xPct: 23.5,
    yPct: 82.5,
    titleEn: 'Sourcing district',
    titleHi: 'स्रोत जिला',
    noteEn:
      'The district in Bihar or Jharkhand where this batch was grown, alongside the FPO credit on the back.',
    noteHi: 'बिहार या झारखंड का वह जिला जहाँ यह बैच उगाया गया, और पीछे एफपीओ का नाम।',
  },
  {
    num: 15,
    side: 'front',
    xPct: 16.5,
    yPct: 40,
    titleEn: 'GI mark (when authorised)',
    titleHi: 'जीआई चिह्न (पंजीकरण के बाद)',
    noteEn:
      'Displayed only on Katarni rice and Mithila makhana after GI Authorised User registration.',
    noteHi: 'केवल जीआई अधिकृत उपयोगकर्ता पंजीकरण के बाद कतरनी चावल और मखाना पर।',
  },
  {
    num: 16,
    side: 'back',
    xPct: 58,
    yPct: 92.8,
    titleEn: 'Pack material & disposal',
    titleHi: 'पैकेट सामग्री और निपटान',
    noteEn:
      'EPR registration and plastic category printed in the footer alongside the GS1 barcode.',
    noteHi: 'पैकेट के निचले हिस्से में GS1 बारकोड के साथ EPR पंजीकरण और प्लास्टिक श्रेणी की स्पष्ट जानकारी।',
  },
];

export const FIELD_TO_PACK_STEPS = [
  {
    step: 1,
    titleEn: 'Harvest',
    titleHi: 'फसल कटाई',
    descEn: 'Partner farmer field in Garhwa, Palamu, Bhagalpur or Mithila, recorded with season.',
    descHi: 'गढ़वा, पलामू, भागलपुर या मिथिला में किसान के खेत से कटाई, मौसम दर्ज।',
  },
  {
    step: 2,
    titleEn: 'Collection',
    titleHi: 'एफपीओ संग्रह',
    descEn: 'FPO collection counter: electronic weighing and printed price slip.',
    descHi: 'एफपीओ संग्रह केंद्र पर इलेक्ट्रॉनिक तौल और पक्की कीमत की पर्ची।',
  },
  {
    step: 3,
    titleEn: 'Quality check',
    titleHi: 'गुणवत्ता जांच',
    descEn: 'Moisture meter and grain sieve check before a lot enters storage.',
    descHi: 'भंडारण से पहले नमी मीटर और छलनी से अनाज की जांच।',
  },
  {
    step: 4,
    titleEn: 'Milling',
    titleHi: 'छोटी खेप में पिसाई',
    descEn: 'Small-batch milling, with the milling date applied directly to the batch ledger.',
    descHi: 'छोटी खेप में कुटाई-पिसाई और बैच रजिस्टर में पिसाई की तारीख दर्ज।',
  },
  {
    step: 5,
    titleEn: 'Packing',
    titleHi: 'पैकिंग और कोड',
    descEn: 'Pouches filled, sealed, date-stamped and assigned a traceable QR code.',
    descHi: 'पाउच की भराई, सीलिंग, तारीख मुहर और क्यूआर बैच कोड।',
  },
  {
    step: 6,
    titleEn: 'To you',
    titleHi: 'आपके घर तक',
    descEn: 'Kadma store shelf and fixed-day Jamshedpur doorstep delivery.',
    descHi: 'कदमा स्टोर शेल्फ और तय दिनों पर जमशेदपुर में घर तक डिलीवरी।',
  },
];
