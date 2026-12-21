'use client';

import Link from 'next/link';

export default function WebRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-start px-4 py-20 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-sindoor-600">
        Temporary error
      </p>
      <h1 className="mt-2 font-display text-3xl text-neel-900">
        Something interrupted loading this page
      </h1>
      <p className="mt-3 text-sm text-ink-600">
        Please try reloading. You can also browse batch lab reports or return to the Agahani home
        page.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex h-11 items-center rounded-lg bg-haldi-500 px-5 text-sm font-semibold text-neel-950 hover:bg-haldi-400"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-lg border border-ink-300 bg-white px-5 text-sm font-semibold text-neel-900 hover:bg-paper-100"
        >
          Back home
        </Link>
      </div>
    </main>
  );
}
