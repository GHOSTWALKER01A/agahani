'use client';

import Link from 'next/link';
import type { PublicLabReport } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import {
  IconArrowRight,
  IconCheck,
  IconDownload,
  IconShieldCheck,
} from '@/shared/components/Icons';

interface BatchReportViewProps {
  report: PublicLabReport;
}

export function BatchReportView({ report }: BatchReportViewProps) {
  const { locale, t } = useLocale();
  const isHeldBack = report.status === 'HELD_BACK';

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/tests"
          className="text-sm font-semibold text-neel-900 underline underline-offset-4"
        >
          ← {t('All batch lab reports', 'सभी बैच रिपोर्ट')}
        </Link>
        <span className="font-mono text-sm font-semibold text-ink-700 tabular-nums">
          Batch {report.batchCode}
        </span>
      </div>

      {isHeldBack && (
        <div
          role="alert"
          className="mt-6 rounded-2xl border-2 border-sindoor-600 bg-sindoor-50 p-6 text-sindoor-700"
        >
          <p className="text-lg font-bold">{t('This batch was not sold', 'यह बैच नहीं बेचा गया')}</p>
          {report.heldBackReason && (
            <p className="mt-2 text-sm text-ink-900">{report.heldBackReason}</p>
          )}
          {report.heldBackAction && (
            <p className="mt-1 text-sm font-medium text-ink-900">{report.heldBackAction}</p>
          )}
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-ink-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl text-neel-900 sm:text-4xl">
              {locale === 'hi' ? report.productNameHi : report.productName} · {report.packSizeLabel}
            </h1>
            <p className="mt-2 text-sm text-ink-600 tabular-nums">
              {t(
                `Batch ${report.batchCode} · Milled on ${report.millingDate}`,
                `बैच ${report.batchCode} · पिसाई तारीख ${report.millingDate}`,
              )}
            </p>
          </div>
          {!isHeldBack && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-dhaan-50 px-3.5 py-1.5 text-sm font-semibold text-dhaan-700">
              <IconShieldCheck className="size-4" />
              <span>
                {t('Tested parameters within FSSAI limits', 'जांचे गए सभी मानक FSSAI सीमा में')}
              </span>
            </span>
          )}
        </div>

        <div className="mt-6 grid gap-4 border-t border-ink-200 pt-6 sm:grid-cols-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              {t('Batch & Origin', 'बैच और स्रोत')}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-ink-900">{report.sourcingDistrict}</p>
            {report.sourcingFpo && <p className="text-xs text-ink-600">{report.sourcingFpo}</p>}
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              {t('NABL Accredited Lab', 'NABL मान्यता प्राप्त लैब')}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-ink-900">{report.labName}</p>
            <p className="text-xs text-ink-600 tabular-nums">
              Cert {report.nablCertNo} · Report {report.reportNumber}{' '}
              {report.nablScopeUrl && (
                <a
                  href={report.nablScopeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-neel-900 underline"
                >
                  {t('Verify scope', 'प्रमाणन देखें')}
                </a>
              )}
            </p>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              {t('Sample & Report Dates', 'नमूना और रिपोर्ट तिथि')}
            </h2>
            <p className="mt-1.5 text-sm text-ink-900 tabular-nums">
              {t(`Sample drawn: ${report.sampleDrawnOn}`, `नमूना तिथि: ${report.sampleDrawnOn}`)}
            </p>
            <p className="text-xs text-ink-600 tabular-nums">
              {t(`Issued: ${report.reportIssuedOn}`, `जारी तिथि: ${report.reportIssuedOn}`)}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-neel-200 bg-neel-50 p-4 text-sm text-ink-900">
          <p className="font-semibold text-neel-900">
            {t('Plain-language summary', 'सरल भाषा में सारांश')}
          </p>
          <p className="mt-1">{report.summaryEn}</p>
          <p lang="hi" className="mt-1.5 text-ink-700">
            {report.summaryHi}
          </p>
        </div>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-ink-200 text-xs uppercase tracking-wider text-ink-500">
                <th className="py-3 pr-4">{t('Parameter', 'जांच मानक')}</th>
                <th className="py-3 pr-4">{t('Method', 'विधि')}</th>
                <th className="py-3 pr-4">{t('Result', 'परिणाम')}</th>
                <th className="py-3 pr-4">{t('FSSAI Limit', 'FSSAI सीमा')}</th>
                <th className="py-3 text-right">{t('Status', 'स्थिति')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-200">
              {report.results.map((row) => (
                <tr key={row.parameter}>
                  <td className="py-3 pr-4 font-medium text-ink-900">
                    {locale === 'hi' ? (row.parameterHi ?? row.parameter) : row.parameter}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-ink-600">{row.method}</td>
                  <td className="py-3 pr-4 font-semibold text-ink-900 tabular-nums">
                    {row.result}
                  </td>
                  <td className="py-3 pr-4 text-ink-600 tabular-nums">{row.fssaiLimit}</td>
                  <td className="py-3 text-right">
                    {row.passed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-dhaan-50 px-2.5 py-0.5 text-xs font-semibold text-dhaan-700">
                        <IconCheck className="size-3.5" />
                        <span>{t('Pass', 'सही')}</span>
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-sindoor-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                        {t('Fail', 'सीमा से बाहर')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-ink-200 pt-5 text-sm">
          <p className="text-xs text-ink-500">
            {t(
              'A lab report proves only the parameters listed above for this specific sample.',
              'लैब रिपोर्ट केवल ऊपर दर्ज किए गए मानकों और इस विशिष्ट नमूने पर लागू होती है।',
            )}
          </p>
          {report.pdfUrl ? (
            <a
              href={report.pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-neel-900 px-4 text-sm font-semibold text-white hover:bg-neel-800"
            >
              <IconDownload className="size-4" />
              <span>{t('Download original lab PDF', 'मूल लैब PDF डाउनलोड करें')}</span>
            </a>
          ) : (
            <span className="text-xs font-medium text-ink-500">
              {t(
                'Original signed PDF archived at Kadma store & API storage',
                'मूल हस्ताक्षरित PDF कदमा स्टोर पर उपलब्ध',
              )}
            </span>
          )}
        </div>
      </div>

      {report.journeyDates && (
        <div className="mt-8 rounded-2xl border border-ink-200 bg-white p-6">
          <h2 className="font-display text-2xl text-neel-900">
            {t(`Batch ${report.batchCode} journey`, `बैच ${report.batchCode} की यात्रा`)}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: t('1. Harvest', '1. कटाई'), val: report.journeyDates.harvest },
              { label: t('2. Collected', '2. संग्रह'), val: report.journeyDates.collected },
              { label: t('3. Moisture check', '3. नमी जांच'), val: report.journeyDates.checked },
              { label: t('4. Milled', '4. पिसाई'), val: report.journeyDates.milled },
              { label: t('5. Packed', '5. पैकिंग'), val: report.journeyDates.packed },
              {
                label: t('6. First sold', '6. पहली बिक्री'),
                val: report.journeyDates.firstSold ?? t('Held back', 'रोका गया'),
              },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-ink-100 bg-paper-50 p-3">
                <p className="text-xs font-semibold text-neel-900">{s.label}</p>
                <p className="mt-1 text-sm text-ink-700 tabular-nums">{s.val}</p>
              </div>
            ))}
          </div>
          <div className="mt-5">
            <Link
              href="/#products"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-neel-900 underline underline-offset-4"
            >
              <span>{t('Back to products and prices', 'अनाज और दाम देखें')}</span>
              <IconArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
