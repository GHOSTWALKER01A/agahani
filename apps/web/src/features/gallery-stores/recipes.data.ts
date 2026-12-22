import type { PublicProductSlug } from '@agahani/shared';
import { GI_AUTHORISED } from '@/core/config/site';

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
    summaryEn:
      'Crisp whole-wheat shells stuffed with spiced roasted chana sattu, mustard oil, ajwain and pickle masala.',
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
    summaryEn:
      'A classic five-minute summer drink whisked smooth with roasted cumin, black salt, mint and lemon.',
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
    summaryEn:
      'Slow-simmered short-grain rice in full-cream milk finished with ghee-toasted makhana and green cardamom.',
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
    summaryEn:
      'Deeply nutty, slow-roasted desi chana besan bound with warm cow ghee and bura sugar.',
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
