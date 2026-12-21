import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-start px-4 py-20 sm:px-6">
      <p className="text-sm font-semibold text-sindoor-600">404</p>
      <h1 className="mt-2 font-display text-4xl text-neel-900">Page not found</h1>
      <p className="mt-3 text-base text-ink-600">
        If you scanned a batch QR code or followed an old link, search the batch code on our lab
        reports page or return home.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-lg bg-neel-900 px-5 text-sm font-semibold text-white hover:bg-neel-800"
        >
          Go to Agahani home
        </Link>
        <Link
          href="/tests"
          className="inline-flex h-11 items-center rounded-lg border border-ink-300 bg-white px-5 text-sm font-semibold text-neel-900 hover:bg-paper-100"
        >
          Search batch reports
        </Link>
      </div>
    </main>
  );
}
