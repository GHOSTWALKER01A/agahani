import { getHomePageData } from '@/core/api/public-api';
import { ProductsSection } from '@/features/catalog/ProductsSection';
import { GalleryStoresSection } from '@/features/gallery-stores/GalleryStoresSection';
import { FarmersSection } from '@/features/hero/FarmersSection';
import { PackagingSection } from '@/features/packaging/PackagingSection';
import { ReviewsSection } from '@/features/reviews/ReviewsSection';
import { getFilmData } from '@/features/scroll-film/film-data';
import { ScrollFilm } from '@/features/scroll-film/ScrollFilm';
import { AreasSection } from '@/features/service-areas/AreasSection';

export const revalidate = 1800;

export default async function HomePage() {
  // The film shows live records only; a card with nothing behind it stays away.
  const [film, { stores, network, products, stories, reviews }] = await Promise.all([
    getFilmData(false),
    getHomePageData(),
  ]);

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
      <div id="top">
        <ScrollFilm data={film} />
      </div>
      <FarmersSection stories={stories} />
      <ReviewsSection summary={reviews.summary} reviews={reviews.items} />
      <AreasSection network={network} />
      <ProductsSection products={products} />
      <PackagingSection />
      <GalleryStoresSection stores={stores} network={network} />
    </main>
  );
}
