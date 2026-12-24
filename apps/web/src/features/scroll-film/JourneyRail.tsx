'use client';

import { useLocale } from '@/core/i18n/locale-provider';
import { COPY } from './film-copy';
import { useFilm } from './film-context';
import { useFilmFrame } from './film-store';
import { RAIL, RAIL_RANGE, railStepAt } from './scrollFilm.config';

/** Six-step progress bar. Replaces the site header from frame 25. */
export function JourneyRail({ onSkip }: { onSkip: () => void }) {
  const { store, jump } = useFilm();
  const { locale, setLocale, t } = useLocale();
  const on = useFilmFrame(store, (f) => f >= RAIL_RANGE.from);
  const step = useFilmFrame(store, railStepAt);
  // Whole percent is enough for the line and avoids a render on every frame.
  const pct = useFilmFrame(store, (f) => {
    const i = railStepAt(f);
    if (i < 0) return 0;
    const a = RAIL[i];
    const b = RAIL[i + 1];
    if (!a || !b) return 100;
    return Math.round(((i + (f - a.at) / (b.at - a.at)) / (RAIL.length - 1)) * 100);
  });
  const label = (i: number) => {
    const r = RAIL[i];
    return r ? t(r.en, r.hi) : '';
  };

  return (
    <nav
      aria-label={t(COPY.railLabel.en, COPY.railLabel.hi)}
      data-on={on}
      className="film-rail absolute inset-x-0 top-0 z-30 flex h-16 items-center gap-5 bg-neel-900 px-6 text-white shadow-sm film-c:h-14 film-c:gap-3 film-c:px-3 film-s:h-10"
    >
      <span
        lang="hi"
        className="font-display text-2xl leading-none text-haldi-400 film-p:hidden film-s:text-xl"
      >
        अगहनी
      </span>
      <p
        aria-live="off"
        className="hidden min-w-[88px] text-base leading-tight font-semibold film-c:block"
      >
        {label(Math.max(0, step))}
      </p>
      <div className="relative flex-1">
        <div className="absolute top-[7px] right-[8.33%] left-[8.33%] h-0.5 bg-neel-700 film-c:top-1/2 film-c:-translate-y-1/2">
          <div
            className="h-full origin-left bg-haldi-400"
            style={{ transform: `scaleX(${pct / 100})` }}
          />
        </div>
        <ol className="relative grid grid-cols-6">
          {RAIL.map((r, i) => (
            <li key={r.id} className="flex justify-center">
              <button
                type="button"
                onClick={() => jump(r.at)}
                aria-current={i === step ? 'step' : undefined}
                aria-label={t(r.en, r.hi)}
                className="group flex flex-col items-center gap-1 rounded text-sm film-c:min-h-11 film-s:min-h-10 film-c:min-w-6 film-c:justify-center"
              >
                <span
                  className={`block size-4 rounded-full border-2 ${
                    i <= step ? 'border-haldi-400 bg-haldi-400' : 'border-neel-300 bg-neel-900'
                  } ${i === step ? 'ring-4 ring-haldi-400/30' : ''}`}
                />
                <span
                  className={`whitespace-nowrap film-c:hidden ${
                    i === step
                      ? 'font-semibold text-haldi-400'
                      : 'text-neel-100 group-hover:text-white'
                  }`}
                >
                  {t(r.en, r.hi)}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <a
        href="#after-film"
        onClick={(e) => {
          e.preventDefault();
          onSkip();
        }}
        className="text-sm whitespace-nowrap text-neel-100 underline underline-offset-4 hover:text-white film-p:hidden"
      >
        {t(COPY.skip.en, COPY.skip.hi)}
      </a>
      <div
        role="group"
        aria-label={t('Language', 'भाषा')}
        className="inline-flex h-10 film-s:h-8 shrink-0 items-center rounded-md border border-neel-700 bg-neel-950/60 p-0.5 text-sm"
      >
        {(['en', 'hi'] as const).map((l) => (
          <button
            key={l}
            type="button"
            lang={l}
            onClick={() => setLocale(l)}
            aria-pressed={locale === l}
            aria-label={l === 'en' ? 'English' : 'हिंदी'}
            className={`h-full min-w-9 rounded px-2 ${
              locale === l ? 'bg-haldi-500 font-semibold text-neel-950' : 'text-neel-100'
            }`}
          >
            {l === 'en' ? 'EN' : 'हि'}
          </button>
        ))}
      </div>
    </nav>
  );
}
