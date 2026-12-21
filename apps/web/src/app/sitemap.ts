import type { MetadataRoute } from 'next';
import { RECIPES } from '@/features/gallery-stores/recipes.data';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://agahani.in';
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/farmers`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/tests`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    ...RECIPES.map((r) => ({
      url: `${base}/recipes/${r.slug}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];
}
