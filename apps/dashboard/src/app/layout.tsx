import type { Metadata, Viewport } from 'next';
import { Mukta, Rozha_One } from 'next/font/google';
import type { ReactNode } from 'react';
import { Providers } from './providers';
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
  title: { default: 'Agahani dashboard', template: '%s | Agahani dashboard' },
  description: 'Farmers, FPOs, requests, assistance and resources for Agahani.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#1F2E5A' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${mukta.variable} ${rozha.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
