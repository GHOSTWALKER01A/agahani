import type { Metadata } from 'next';
import { ButtonLink } from '@/shared/components/ui/button';

export const metadata: Metadata = { title: 'Page not found' };

/** Any URL that matches no route. Records that don't exist use (app)/not-found inside the shell. */
export default function RootNotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl text-neel-900">This page doesn’t exist</h1>
        <p className="mt-2 text-ink-600">Check the address, or start again from the home page.</p>
        <ButtonLink href="/" className="mt-6">
          Go to the home page
        </ButtonLink>
      </div>
    </main>
  );
}
