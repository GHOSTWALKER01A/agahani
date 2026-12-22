'use client';

import { useState } from 'react';
import { GI_AUTHORISED, SITE } from '@/core/config/site';
import { useLocale } from '@/core/i18n/locale-provider';
import { PRODUCT_CATALOG } from '@/features/catalog/catalog.data';
import { FIELD_TO_PACK_STEPS, PACK_CALLOUTS } from '@/features/packaging/packaging.data';
import { PackBack } from '@/features/packaging/PackBack';
import { PackFront } from '@/features/packaging/PackFront';
import { IconChevronLeft, IconChevronRight } from '@/shared/components/Icons';

export function PackagingSection() {
  const { locale, t } = useLocale();
  const [selectedNum, setSelectedNum] = useState<number>(1);
  const activeCallout = PACK_CALLOUTS.find((c) => c.num === selectedNum) ?? PACK_CALLOUTS[0]!;
  const makhanaMeta = PRODUCT_CATALOG.find((p) => p.slug === 'makhana')!;

  const stepCallout = (delta: -1 | 1) => {
    const next = ((selectedNum - 1 + delta + PACK_CALLOUTS.length) % PACK_CALLOUTS.length) + 1;
    setSelectedNum(next);
  };

  return (
    <section
      id="packaging"
      className="border-t border-ink-200 bg-neel-900 py-14 text-white lg:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl text-haldi-400 sm:text-4xl">
            {t(
              'Know your pack: sixteen details printed for a reason',
              'अपने पैकेट को जानें: हर जानकारी का कारण',
            )}
          </h2>
          <p className="mt-2 text-base text-neel-100">
            {t(
              'Tap any numbered dot on the front or back of the Agahani pouch to inspect what is printed on the label and why it sits there.',
              'पैकेट के आगे या पीछे किसी भी नंबर वाले बिंदु पर टैप करें और जानें कि वह जानकारी क्यों छपी है।',
            )}
          </p>
        </div>

        <div className="mt-9 grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-start">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neel-200">
                {t('Front panel', 'आगे का हिस्सा')}
              </p>
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-neel-700 bg-[#0F2E28] shadow-2xl">
                <PackFront
                  slug={makhanaMeta.slug}
                  nameEn={makhanaMeta.nameEn}
                  nameHi={makhanaMeta.nameHi}
                  packSizeLabel={makhanaMeta.packSizeLabel}
                  packSizeKg={makhanaMeta.packSizeKg}
                  sourcingDistrict={makhanaMeta.sourcingDistrict}
                  milledDayMonth={locale === 'hi' ? '23 नव॰' : '23 Nov'}
                  milledYear="2026"
                  mrpInr={makhanaMeta.fallbackMrpInr}
                  pricePerKgInr={
                    Math.round((makhanaMeta.fallbackPriceInr / makhanaMeta.packSizeKg) * 10) / 10
                  }
                  sellingPriceInr={makhanaMeta.fallbackPriceInr}
                  showGiBadge={GI_AUTHORISED}
                  showGiPlaceholder={!GI_AUTHORISED}
                  locale={locale}
                />

                {PACK_CALLOUTS.filter((c) => c.side === 'front').map((c) => {
                  const active = c.num === selectedNum;
                  return (
                    <button
                      key={c.num}
                      type="button"
                      onClick={() => setSelectedNum(c.num)}
                      aria-label={`${c.num}. ${locale === 'hi' ? c.titleHi : c.titleEn}`}
                      aria-pressed={active}
                      style={{ left: `${c.xPct}%`, top: `${c.yPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex size-7 items-center justify-center rounded-full border-2 text-xs font-bold tabular-nums shadow-md transition-transform ${
                        active
                          ? 'z-20 scale-125 border-white bg-sindoor-600 text-white ring-4 ring-haldi-400/60'
                          : 'z-10 border-neel-950 bg-haldi-400 text-neel-950 hover:scale-110'
                      }`}
                    >
                      {c.num}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neel-200">
                {t('Back panel', 'पीछे का हिस्सा')}
              </p>
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-neel-700 bg-[#0F2E28] shadow-2xl">
                <PackBack
                  locale={locale}
                  showGiBadge={GI_AUTHORISED}
                  batchCode={makhanaMeta.fallbackBatchCode}
                />

                {PACK_CALLOUTS.filter((c) => c.side === 'back').map((c) => {
                  const active = c.num === selectedNum;
                  return (
                    <button
                      key={c.num}
                      type="button"
                      onClick={() => setSelectedNum(c.num)}
                      aria-label={`${c.num}. ${locale === 'hi' ? c.titleHi : c.titleEn}`}
                      aria-pressed={active}
                      style={{ left: `${c.xPct}%`, top: `${c.yPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex size-7 items-center justify-center rounded-full border-2 text-xs font-bold tabular-nums shadow-md transition-transform ${
                        active
                          ? 'z-20 scale-125 border-white bg-sindoor-600 text-white ring-4 ring-haldi-400/60'
                          : 'z-10 border-neel-950 bg-haldi-400 text-neel-950 hover:scale-110'
                      }`}
                    >
                      {c.num}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border border-neel-700 bg-neel-950/70 p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-9 items-center justify-center rounded-full bg-haldi-500 text-sm font-bold text-neel-950 tabular-nums">
                    {activeCallout.num}
                  </span>
                  <span className="rounded-full border border-neel-700 bg-neel-900 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-neel-200">
                    {activeCallout.side === 'front'
                      ? t('Front panel', 'आगे का हिस्सा')
                      : t('Back panel', 'पीछे का हिस्सा')}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepCallout(-1)}
                    aria-label={t('Previous pack detail', 'पिछली जानकारी')}
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-neel-700 text-neel-100 hover:bg-neel-800"
                  >
                    <IconChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepCallout(1)}
                    aria-label={t('Next pack detail', 'अगली जानकारी')}
                    className="inline-flex size-9 items-center justify-center rounded-lg border border-neel-700 text-neel-100 hover:bg-neel-800"
                  >
                    <IconChevronRight className="size-4" />
                  </button>
                </div>
              </div>
              <h3 className="mt-4 text-xl font-semibold text-white">
                {locale === 'hi' ? activeCallout.titleHi : activeCallout.titleEn}
              </h3>
              <p className="mt-2 text-base leading-relaxed text-neel-100">
                {locale === 'hi' ? activeCallout.noteHi : activeCallout.noteEn}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-neel-800 bg-neel-950/40 p-3 text-xs sm:grid-cols-4 lg:grid-cols-2">
              {PACK_CALLOUTS.map((c) => (
                <button
                  key={c.num}
                  type="button"
                  onClick={() => setSelectedNum(c.num)}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                    c.num === selectedNum
                      ? 'bg-haldi-500 font-semibold text-neel-950'
                      : 'text-neel-100 hover:bg-neel-800'
                  }`}
                >
                  <span className="w-4 shrink-0 tabular-nums opacity-75">{c.num}.</span>
                  <span className="truncate">{locale === 'hi' ? c.titleHi : c.titleEn}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-14 border-t border-neel-800 pt-10">
          <h3 className="font-display text-2xl text-haldi-400 sm:text-3xl">
            {t('From field to pack in six dated steps', 'खेत से पैकेट तक छह दर्ज चरण')}
          </h3>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {FIELD_TO_PACK_STEPS.map((st) => (
              <div key={st.step} className="rounded-xl border border-neel-700 bg-neel-800/60 p-4">
                <p className="text-xs font-semibold text-haldi-400 tabular-nums">
                  {t(`Step ${st.step}`, `चरण ${st.step}`)}
                </p>
                <p className="mt-1 text-base font-semibold text-white">
                  {locale === 'hi' ? st.titleHi : st.titleEn}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-neel-100">
                  {locale === 'hi' ? st.descHi : st.descEn}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-neel-700 bg-neel-950/60 p-4 text-sm text-neel-100">
          <p>
            <strong className="font-semibold text-white">
              {t('Pack material and waste:', 'पैकेट सामग्री और निपटान:')}
            </strong>{' '}
            {t(
              'Our pouches use multi-layer food-grade laminated plastic (not municipal-recyclable) to block monsoon moisture without chemical preservatives.',
              'मानसून की नमी से बिना किसी रसायन के अनाज को सुरक्षित रखने के लिए हम मल्टी-लेयर फूड-ग्रेड लैमिनेटेड पाउच उपयोग करते हैं (सामान्य रीसायकल योग्य नहीं)।',
            )}{' '}
            {SITE.takeBackBoxLive &&
              t(
                'Return clean, dry empty pouches to the take-back box at our Kadma store.',
                'साफ और सूखे खाली पाउच हमारे कदमा स्टोर के संग्रह बॉक्स में वापस कर सकते हैं।',
              )}
          </p>
        </div>
      </div>
    </section>
  );
}
