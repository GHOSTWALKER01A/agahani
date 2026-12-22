import type { PublicProductSlug } from '../schemas/public';

export interface CanonicalProductMeta {
  slug: PublicProductSlug;
  nameEn: string;
  nameHi: string;
  giNameEn?: string;
  giNameHi?: string;
  hsnCode: string | null;
  sortOrder: number;
  description: string;
}

/** Canonical product identity shared across API, seed, and public website. */
export const CANONICAL_PRODUCTS: readonly CanonicalProductMeta[] = [
  {
    slug: 'everyday-rice',
    nameEn: 'Everyday rice',
    nameHi: 'रोज़ाना चावल',
    hsnCode: '1006',
    sortOrder: 1,
    description: 'Household rice; the acquisition product.',
  },
  {
    slug: 'katarni-rice',
    nameEn: 'Aromatic short-grain rice',
    nameHi: 'सुगंधित छोटा चावल',
    giNameEn: 'Katarni rice',
    giNameHi: 'कतरनी चावल',
    hsnCode: '1006',
    sortOrder: 2,
    description:
      'Aromatic short-grain rice from Bhagalpur and Banka. GI claims need Authorised User registration.',
  },
  {
    slug: 'chana-dal',
    nameEn: 'Chana dal',
    nameHi: 'चना दाल',
    hsnCode: '0713',
    sortOrder: 3,
    description: 'Split desi chana.',
  },
  {
    slug: 'tur-dal',
    nameEn: 'Tur dal',
    nameHi: 'अरहर दाल',
    hsnCode: '0713',
    sortOrder: 4,
    description: 'Split arhar / pigeon pea.',
  },
  {
    slug: 'besan',
    nameEn: 'Besan',
    nameHi: 'बेसन',
    hsnCode: '1106',
    sortOrder: 5,
    description: 'Chana flour, milled in small batches.',
  },
  {
    slug: 'sattu',
    nameEn: 'Sattu',
    nameHi: 'सत्तू',
    hsnCode: '1106',
    sortOrder: 6,
    description: 'Roasted chana flour. Margin product.',
  },
  {
    slug: 'makhana',
    nameEn: 'Makhana',
    nameHi: 'मखाना',
    giNameEn: 'Mithila makhana',
    giNameHi: 'मिथिला मखाना',
    hsnCode: null,
    sortOrder: 7,
    description:
      'Fox nut from Mithila ponds. Margin product. GI claims need Authorised User registration.',
  },
];

export const PRODUCT_NAMES_BY_SLUG: Record<string, { name: string; nameHi: string }> =
  Object.fromEntries(
    CANONICAL_PRODUCTS.map((p) => [
      p.slug,
      { name: p.giNameEn ?? p.nameEn, nameHi: p.giNameHi ?? p.nameHi },
    ]),
  );
