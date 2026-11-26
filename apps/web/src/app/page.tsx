import { getHomePageData } from '@/lib/api';
import { HeroSection } from '@/components/hero-section';
import { ReviewsSection } from '@/components/reviews-section';
import { AreasSection } from '@/components/areas-section';
import { ProductsSection } from '@/components/products-section';
import { PackagingSection } from '@/components/packaging-section';
import { GalleryStoresSection } from '@/components/gallery-stores-section';

export const revalidate = 1800;

export default async function HomePage() {
  const { stores, network, products, stories, reviews, reports } = await getHomePageData();
  const sattuProduct = products.find((p) => p.slug === 'sattu') ?? products[0];

  const storeJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'GroceryStore',
    name: 'Agahani Kadma',
    url: 'https://agahani.in',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Kadma Market Road',
      addressLocality: 'Jamshedpur',
      addressRegion: 'JH',
      postalCode: '831005',
      addressCountry: 'IN',
    },
  };

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd) }}
      />
      <HeroSection
        stories={stories}
        reviews={reviews.items}
        reports={reports}
        sampleMillingDate={sattuProduct?.latestMillingDate ?? '2026-11-21'}
        sampleBatchCode={sattuProduct?.latestBatchCode ?? 'B2611-03'}
      />
      <ReviewsSection summary={reviews.summary} reviews={reviews.items} />
      <AreasSection network={network} />
      <ProductsSection products={products} />
      <PackagingSection />
      <GalleryStoresSection stores={stores} network={network} />
    </main>
  );
}
