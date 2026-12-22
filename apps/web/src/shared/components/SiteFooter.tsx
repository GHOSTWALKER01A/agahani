'use client';

import Link from 'next/link';
import { SITE } from '@/core/config/site';
import { useLocale } from '@/core/i18n/locale-provider';
import { FooterSubscribeBar } from './FooterSubscribeBar';

export function SiteFooter() {
  const { t } = useLocale();

  return (
    <footer className="border-t border-ink-200 bg-white pb-20 text-ink-700 md:pb-0">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <FooterSubscribeBar />

        <div className="mt-10 grid gap-8 border-t border-ink-200 pt-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p lang="hi" className="font-display text-3xl text-neel-900">
              अगहनी
            </p>
            <p className="mt-2 text-sm text-ink-600">
              {t(
                'Staples sourced from partner FPOs in Bihar and Jharkhand, milled in small batches and dated on the front of every pack.',
                'बिहार और झारखंड के किसान समूहों से खरीदे गए अनाज और दालें, छोटे बैच में पिसाई और हर पैकेट पर स्पष्ट तारीख।',
              )}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-neel-900">{t('Explore', 'मुख्य पृष्ठ')}</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href="/farmers"
                  className="hover:text-neel-900 hover:underline underline-offset-4"
                >
                  {t('All farmer stories', 'सभी किसान कहानियाँ')}
                </Link>
              </li>
              <li>
                <Link
                  href="/tests"
                  className="hover:text-neel-900 hover:underline underline-offset-4"
                >
                  {t('Batch lab reports (/tests)', 'बैच लैब रिपोर्ट (/tests)')}
                </Link>
              </li>
              <li>
                <Link
                  href="/#products"
                  className="hover:text-neel-900 hover:underline underline-offset-4"
                >
                  {t('Products and prices', 'अनाज और दाम')}
                </Link>
              </li>
              <li>
                <Link
                  href="/#packaging"
                  className="hover:text-neel-900 hover:underline underline-offset-4"
                >
                  {t('Know your pack', 'पैकेट को जानें')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-neel-900">
              {t('Stores & Kitchen', 'स्टोर और रसोई')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>{t('Kadma Market Road, Jamshedpur 831005', 'कदमा मार्केट रोड, जमशेदपुर 831005')}</li>
              <li>{t('Sonari Main Road, Jamshedpur 831011', 'सोनारी मेन रोड, जमशेदपुर 831011')}</li>
              <li>
                <Link
                  href="/recipes/litti-chokha"
                  className="hover:text-neel-900 hover:underline underline-offset-4"
                >
                  {t('Cook with Agahani', 'अगहनी रसोई')}
                </Link>
              </li>
              <li>
                <Link
                  href="/#partner"
                  className="hover:text-neel-900 hover:underline underline-offset-4"
                >
                  {t('Sell with us (FPOs)', 'हमारे साथ बेचें (एफपीओ)')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-neel-900">
              {t('Compliance & Contact', 'लाइसेंस और संपर्क')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href={`mailto:${SITE.email}`}
                  className="hover:text-neel-900 hover:underline underline-offset-4"
                >
                  {SITE.email}
                </a>
              </li>
              {SITE.phone && (
                <li>
                  <a href={`tel:${SITE.phone}`} className="hover:text-neel-900">
                    {SITE.phone}
                  </a>
                </li>
              )}
              <li>
                <Link
                  href="/privacy"
                  className="hover:text-neel-900 hover:underline underline-offset-4"
                >
                  {t('Privacy notice (DPDP)', 'गोपनीयता सूचना')}
                </Link>
              </li>
              {SITE.fssai && (
                <li className="tabular-nums text-xs text-ink-600">FSSAI Lic. No. {SITE.fssai}</li>
              )}
              {SITE.eprReg && (
                <li className="tabular-nums text-xs text-ink-600">
                  EPR Plastic Reg. {SITE.eprReg}
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-ink-200 pt-6 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {SITE.legalName}.{' '}
            {t('Jamshedpur, Jharkhand.', 'जमशेदपुर, झारखंड।')}
          </p>
          <p>
            {t(
              'State map outlines derived from DataMeet India (CC BY 4.0).',
              'राज्य मानचित्र सीमाएं DataMeet India (CC BY 4.0) पर आधारित।',
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}
