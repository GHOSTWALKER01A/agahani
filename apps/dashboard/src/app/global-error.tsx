'use client';

import './globals.css';

const digestOf = (error: unknown) =>
  error instanceof Error && 'digest' in error && typeof error.digest === 'string'
    ? error.digest
    : undefined;

/**
 * Last-resort error page, used only when the root layout itself fails. It replaces that layout,
 * so it renders its own document and depends on nothing the layout provides (fonts, providers).
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = digestOf(error);
  return (
    <html lang="en">
      <body>
        <title>Something went wrong | Agahani dashboard</title>
        <main className="grid min-h-dvh place-items-center px-6">
          <div
            role="alert"
            className="max-w-lg rounded-lg border border-sindoor-200 bg-sindoor-50 p-6 text-sindoor-900"
          >
            <h1 className="font-display text-2xl">The dashboard couldn’t start</h1>
            <p className="mt-2 text-sm text-sindoor-800">
              Something went wrong while loading the page. Try again, or reload if it keeps
              happening.
            </p>
            {digest && (
              <p className="mt-2 text-xs text-sindoor-700">
                Reference: <code className="font-mono select-all">{digest}</code>
              </p>
            )}
            <button
              type="button"
              onClick={() => retry()}
              className="mt-4 rounded-md border border-sindoor-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-sindoor-100"
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
