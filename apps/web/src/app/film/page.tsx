import type { Metadata } from 'next';
import { getHomePageData } from '@/core/api/public-api';
import { ProductsSection } from '@/features/catalog/ProductsSection';
import { getFilmData } from '@/features/scroll-film/film-data';
import { ScrollFilm } from '@/features/scroll-film/ScrollFilm';

/** Review page for the illustrated scroll film. Not linked from the site and kept out of search. */
export const metadata: Metadata = {
  title: 'Scroll film review',
  robots: { index: false, follow: false },
};

export const revalidate = 300;

export default async function FilmPage() {
  const [film, home] = await Promise.all([getFilmData(true), getHomePageData()]);
  return (
    <main>
      <ScrollFilm data={film} />
      <ProductsSection products={home.products} />
    </main>
  );
}
