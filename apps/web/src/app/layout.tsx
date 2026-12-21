import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { Mukta, Rozha_One } from 'next/font/google';
import type { ReactNode } from 'react';
import { SiteProvider } from '@/core/api/site-provider';
import { LOCALE_COOKIE_KEY } from '@/core/config/site';
import type { Locale } from '@/core/i18n/locale-provider';
import { SiteFooter } from '@/shared/components/SiteFooter';
import { SiteHeader } from '@/shared/components/SiteHeader';
import './globals.css';

const mukta = Mukta({
  subsets: ['latin', 'devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mukta',
  display: 'swap',
});

const rozha = Rozha_One({
  subsets: ['latin', 'devanagari'],
  weight: '400',
  variable: '--font-rozha',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://agahani.in'),
  title: {
    default: 'Agahani | अगहनी — Grown by people you can name. Milled on a date you can read.',
    template: '%s | Agahani — अगहनी',
  },
  description:
    'Rice, dal, besan, sattu and makhana from farmer groups in Bihar and Jharkhand, milled in small batches with the milling date printed large and batch lab reports published.',
  openGraph: {
    title: 'Agahani | अगहनी — Dated, batch-tested staples from Bihar and Jharkhand',
    description: 'Every pack carries its milling date, sourcing district and batch lab report.',
    locale: 'en_IN',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#1F2E5A',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const initialLocale: Locale = cookieStore.get(LOCALE_COOKIE_KEY)?.value === 'hi' ? 'hi' : 'en';

  return (
    <html
      lang={initialLocale === 'hi' ? 'hi-IN' : 'en-IN'}
      className={`${mukta.variable} ${rozha.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-paper-50 text-ink-900">
        <SiteProvider initialLocale={initialLocale}>
          <SiteHeader />
          <div id="main-content" className="flex-1">
            {children}
          </div>
          <SiteFooter />
        </SiteProvider>
      </body>
    </html>
  );
}
