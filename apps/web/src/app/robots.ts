import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/backend/', '/call/'] }],
    sitemap: 'https://agahani.in/sitemap.xml',
  };
}
