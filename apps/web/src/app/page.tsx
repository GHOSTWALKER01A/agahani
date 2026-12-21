import { getHomePageData } from '@/core/api/public-api';
import { ProductsSection } from '@/features/catalog/ProductsSection';
import { GalleryStoresSection } from '@/features/gallery-stores/GalleryStoresSection';
import { HeroSection } from '@/features/hero/HeroSection';
import { PackagingSection } from '@/features/packaging/PackagingSection';
import { ReviewsSection } from '@/features/reviews/ReviewsSection';
import { AreasSection } from '@/features/service-areas/AreasSection';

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
