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
