'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { PublicLabReport, PublicProductSlug } from '@agahani/shared';
import { useLocale } from '@/core/i18n/locale-provider';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import { IconArrowRight, IconFlask, IconSearch, IconShieldCheck } from '@/shared/components/Icons';

interface TestsHubProps {
  reports: PublicLabReport[];
}

export function TestsHub({ reports }: TestsHubProps) {
  const { locale, t } = useLocale();
  const [query, setQuery] = useState('');
  const [productFilter, setProductFilter] = useState<'all' | PublicProductSlug>('all');
  const [monthFilter, setMonthFilter] = useState('all');

  const months = useMemo(() => {
    const set = new Set(reports.map((r) => r.millingDate.slice(0, 7)));
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [reports]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (q && !r.batchCode.toLowerCase().includes(q) && !r.reportNumber.toLowerCase().includes(q))
        return false;
      if (productFilter !== 'all' && r.productSlug !== productFilter) return false;
      if (monthFilter !== 'all' && !r.millingDate.startsWith(monthFilter)) return false;
      return true;
    });
  }, [reports, query, productFilter, monthFilter]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="max-w-3xl">
        <h1 className="font-display text-4xl text-neel-900 sm:text-5xl">
          {t('Batch lab reports', 'बैच लैब रिपोर्ट')}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-700">
          {t(
            'Enter the batch code printed next to the milling date on your pouch to read its NABL lab results. Failed batches are published here too, along with what was done with them.',
            'अपने पैकेट पर पिसाई की तारीख के पास छपा बैच कोड डालें और NABL लैब रिपोर्ट देखें। जो बैच जांच में फेल हुए और नहीं बेचे गए, वे भी यहाँ प्रकाशित हैं।',
          )}
        </p>
      </div>

      <div className="mt-6 rounded-xl border border-neel-200 bg-neel-50 p-4 text-sm text-neel-950">
        <p className="font-semibold text-neel-900">
          {t('Real testing cadence', 'हमारी वास्तविक जांच प्रक्रिया')}
        </p>
        <p className="mt-1 text-ink-700">
          {t(
            'Moisture and physical grain defects are checked at the mill for every batch. Full NABL-accredited lab panels run monthly per product, and for every sattu and makhana batch.',
            'हर बैच की नमी और भौतिक जांच मिल पर होती है। पूर्ण NABL लैब पैनल हर महीने प्रत्येक उत्पाद के लिए, और सत्तू व मखाना के हर बैच के लिए किया जाता है।',
          )}
        </p>
      </div>

      <div className="mt-8 grid gap-4 rounded-2xl border border-ink-200 bg-white p-5 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <label htmlFor="batch-search" className="block text-xs font-semibold text-ink-700">
            {t('Search by batch code', 'बैच कोड से खोजें')}
          </label>
          <div className="relative mt-1.5">
            <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-500" />
            <input
              id="batch-search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                'Enter the batch code from your pack, e.g. B2611-03',
                'पैकेट का बैच कोड डालें, जैसे B2611-03',
              )}
              className="h-11 w-full rounded-lg border border-ink-300 bg-white pr-3 pl-10 text-sm text-ink-900 placeholder:text-ink-500 focus:border-neel-800 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="test-product" className="block text-xs font-semibold text-ink-700">
            {t('Product', 'उत्पाद')}
          </label>
          <select
            id="test-product"
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value as 'all' | PublicProductSlug)}
            className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-sm text-ink-900"
          >
            <option value="all">{t('All products', 'सभी उत्पाद')}</option>
            {PRODUCT_CATALOG.map((p) => (
              <option key={p.slug} value={p.slug}>
                {locale === 'hi' ? p.nameHi : p.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="test-month" className="block text-xs font-semibold text-ink-700">
            {t('Milling month', 'पिसाई माह')}
          </label>
          <select
            id="test-month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-lg border border-ink-300 bg-white px-3 text-sm text-ink-900"
          >
            <option value="all">{t('All months', 'सभी महीने')}</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {filtered.map((rep) => {
          const isHeldBack = rep.status === 'HELD_BACK';
          return (
            <article
              key={rep.id}
              className={`card-lift flex flex-col justify-between rounded-2xl border p-6 ${
                isHeldBack ? 'border-sindoor-600/40 bg-sindoor-50/40' : 'border-ink-200 bg-white'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-neel-900 tabular-nums">
                    {rep.batchCode}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                      isHeldBack ? 'bg-sindoor-600 text-white' : 'bg-dhaan-50 text-dhaan-700'
                    }`}
                  >
                    {isHeldBack ? (
                      t('Held back · Not sold', 'रोका गया · नहीं बेचा गया')
                    ) : (
                      <>
                        <IconShieldCheck className="size-3.5" />
                        <span>{t('Within FSSAI limits', 'FSSAI मानकों के भीतर')}</span>
                      </>
                    )}
                  </span>
                </div>

                <h2 className="mt-3 text-xl font-semibold text-neel-900">
                  {locale === 'hi' ? rep.productNameHi : rep.productName}{' '}
                  <span className="text-sm font-normal text-ink-600">· {rep.packSizeLabel}</span>
                </h2>
                <p className="mt-1 text-xs text-ink-500 tabular-nums">
                  {t(
                    `Milled ${rep.millingDate} · ${rep.sourcingDistrict}`,
                    `पिसाई ${rep.millingDate} · ${rep.sourcingDistrict}`,
                  )}
                </p>

                <p className="mt-3 text-sm leading-relaxed text-ink-700">
                  {locale === 'hi' ? rep.summaryHi : rep.summaryEn}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 pt-4 text-xs">
                <span className="text-ink-500">
                  {rep.labName} ({rep.nablCertNo})
                </span>
                <Link
                  href={`/tests/${encodeURIComponent(rep.batchCode)}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-neel-900 underline underline-offset-4"
                >
                  <IconFlask className="size-4" />
                  <span>{t('Open full batch report', 'पूरी रिपोर्ट देखें')}</span>
                  <IconArrowRight className="size-3.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="mt-8 rounded-2xl border border-ink-200 bg-white p-8 text-center text-sm text-ink-600">
          {t(
            'No published lab report matched that batch code.',
            'इस बैच कोड की कोई रिपोर्ट नहीं मिली।',
          )}
        </div>
      )}
    </main>
  );
}
