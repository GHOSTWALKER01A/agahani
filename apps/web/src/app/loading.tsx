'use client';

import { usePathname } from 'next/navigation';
import { FILM_PACING, PACING, totalVh } from '@/features/scroll-film/scrollFilm.config';

/**
 * The homepage opens with the film, far taller than any skeleton. Something at least as tall stands
 * in for it, or a refresh could not return to where the visitor was.
 */
const FILM_STAND_IN = `${totalVh(PACING[FILM_PACING]) + 4000}vh`;

export default function WebLoading() {
  if (usePathname() === '/') {
    return <div data-scroll-film className="bg-neel-900" style={{ height: FILM_STAND_IN }} />;
  }
  return (
    <main className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="animate-pulse space-y-8">
        <div className="h-12 max-w-xl rounded-xl bg-ink-200/70" />
        <div className="grid gap-6 md:grid-cols-3">
          <div className="h-64 rounded-2xl bg-ink-200/60" />
          <div className="h-64 rounded-2xl bg-ink-200/60" />
          <div className="h-64 rounded-2xl bg-ink-200/60" />
        </div>
      </div>
    </main>
  );
}
