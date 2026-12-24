'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLocale } from '@/core/i18n/locale-provider';
import {
  type FilmAssets,
  type Shape,
  EMPTY_ASSETS,
  FRAME_SIZE,
  SCENE_FRAMES,
  clearSprites,
  drawFrame,
  warmFrame,
} from './art';
import { setFilmFonts } from './art/pouch';
import { clothKey, drawCloth } from './art/side';
import { SHEET_NAMES, type SheetName, setSheet } from './art/real';
import { FilmProvider } from './film-context';
import type { FilmData } from './film-data';
import { createFilmStore, useFilmFrame, type FilmStore } from './film-store';
import { FilmStills } from './FilmStills';
import { JourneyRail } from './JourneyRail';
import { FilmOverlays } from './Overlays';
import { type PackPictures, PackArtwork } from './PackArtwork';
import {
  CHAPTERS,
  LAST_FRAME,
  FILM_PACING,
  PACING,
  RAIL_RANGE,
  type PacingId,
  chapterIndexAt,
  frameAt,
  progressOf,
  totalVh,
} from './scrollFilm.config';
import { easeHeight, fitBeside, fitPicture, visibleHeight } from './stage-fit';

/** Sheets of rendered grain and machines. Colour first, as most frames need only those. */
async function loadSheet(name: SheetName): Promise<void> {
  const url = `/film/${name}.webp`;
  if (typeof createImageBitmap === 'function') {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    setSheet(name, await createImageBitmap(await r.blob()));
    return;
  }
  const img = new Image();
  img.src = url;
  await img.decode();
  setSheet(name, img);
}

// These two match the film-p and film-s variants in globals.css.
const PORTRAIT = '(max-width: 768px), (max-aspect-ratio: 4/5)';
const ON_ITS_SIDE = '(min-aspect-ratio: 27/20) and (max-height: 500px) and (max-width: 1000px)';
/** Height of the review bar on a phone held sideways. */
const REVIEW_BAR = 28;
const REDUCED = '(prefers-reduced-motion: reduce)';
/** Canvas pixels are capped so a large high-density screen still draws inside one frame. */
const MAX_PIXELS = 2_600_000;

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export interface ScrollFilmProps {
  data: FilmData;
}

export function ScrollFilm({ data }: ScrollFilmProps) {
  const reduced = useMedia(REDUCED);
  const portrait = useMedia(PORTRAIT);
  const sideways = useMedia(ON_ITS_SIDE);
  const shape: Shape = portrait && !sideways ? 'portrait' : 'landscape';
  const { locale } = useLocale();
  const [assets, setAssets] = useState<FilmAssets>(EMPTY_ASSETS);

  // Map outlines and fonts. Until they arrive the film draws without them.
  useEffect(() => {
    let live = true;
    void fetch('/geo/bihar-jharkhand.json')
      .then((r) => r.json())
      .then(
        (g: {
          features: {
            properties: { code: 'BR' | 'JH' };
            geometry: { coordinates: [number, number][][] };
          }[];
        }) => {
          if (!live) return;
          const stateRings = g.features.flatMap((f) =>
            f.geometry.coordinates.map((ring) => ({ code: f.properties.code, ring })),
          );
          setAssets((a) => ({ ...a, stateRings }));
        },
      )
      .catch(() => undefined);

    // One repaint once all six are in; a sheet that fails leaves plain shapes in its place.
    void Promise.allSettled(SHEET_NAMES.map(loadSheet)).then(() => {
      if (!live) return;
      clearSprites();
      setAssets((a) => ({ ...a }));
    });

    const css = getComputedStyle(document.documentElement);
    const body = css.getPropertyValue('--font-mukta').trim() || 'sans-serif';
    const display = css.getPropertyValue('--font-rozha').trim() || 'serif';
    void Promise.all([
      document.fonts.load(`600 24px ${body}`, 'Aअ'),
      document.fonts.load(`400 24px ${display}`, 'Aअ'),
    ])
      .catch(() => undefined)
      .then(() => {
        if (!live) return;
        setFilmFonts({ body, display });
        clearSprites();
        setAssets((a) => ({ ...a }));
      });
    return () => {
      live = false;
    };
  }, []);

  // A link such as /#products can arrive before the section it names, and the browser gives up.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id && window.scrollY === 0) document.getElementById(id)?.scrollIntoView();
  }, []);

  const onPacks = useCallback((p: PackPictures) => {
    clearSprites();
    setAssets((a) => ({ ...a, packFront: p.front, packBack: p.back }));
  }, []);

  return (
    <>
      {reduced ? (
        <FilmStills data={data} assets={assets} shape={shape} />
      ) : (
        <FilmStage data={data} assets={assets} shape={shape} sideways={sideways} />
      )}
      <PackArtwork locale={locale} onReady={onPacks} />
      <div id="after-film" tabIndex={-1} className="outline-none" />
    </>
  );
}

export function skipFilm() {
  const el = document.getElementById('after-film');
  el?.scrollIntoView({ behavior: 'instant', block: 'start' });
  el?.focus({ preventScroll: true });
}

function FilmStage({
  data,
  assets,
  shape,
  sideways,
}: {
  data: FilmData;
  assets: FilmAssets;
  shape: Shape;
  sideways: boolean;
}) {
  const { t } = useLocale();
  const wrap = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [store] = useState(createFilmStore);
  const [pacing, setPacing] = useState<PacingId>(FILM_PACING);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const segments = PACING[pacing];
  const goTo = useRef<(frame: number) => void>(() => undefined);
  const jump = useCallback((frame: number) => goTo.current(frame), []);
  const foot = data.preview ? REVIEW_BAR : 0;

  // Paint: one frame number in, one picture out.
  useEffect(() => {
    const cv = canvas.current;
    const c = cv?.getContext('2d', { alpha: false });
    if (!cv || !c) return;
    const { W, H } = FRAME_SIZE[shape];
    /** Stage size, and how much of its height the picture fills just now, in CSS pixels. */
    let size = { w: 0, h: 0 };
    let view = 0;
    let raf = 0;
    let then = 0;
    let cloth = '';
    const fit = (h: number) =>
      sideways ? fitBeside(size.w, h, W, H, foot) : fitPicture(size.w, h, W, H);
    const seen = () => visibleHeight(size.h, window.innerHeight, window.visualViewport?.height);

    const paint = () => {
      if (!size.w) return;
      const dpr = cv.width / size.w;
      const { k, left, top } = fit(view);
      const key = `${left}:${top}:${clothKey(store.get())}`;
      if (sideways && key !== cloth) {
        cloth = key;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawCloth(c, size.w, size.h, left, store.get());
      }
      c.setTransform(k * dpr, 0, 0, k * dpr, left * dpr, top * dpr);
      drawFrame(c, store.get(), shape, assets);
      if (sideways) return;
      // Below the picture the bars are about to leave: its foot, mirrored, until it has grown.
      const end = Math.floor((top + H * k) * dpr);
      const rest = cv.height - end;
      if (rest > 0 && end >= rest) {
        c.setTransform(1, 0, 0, -1, 0, end * 2);
        c.drawImage(cv, 0, end - rest, cv.width, rest, 0, end - rest, cv.width, rest);
      }
    };
    /** Keeps what hangs on the picture, such as map names and pack numbers, lined up with it. */
    const place = () => {
      const { k, left, top } = fit(view);
      const css = stage.current?.style;
      css?.setProperty('--plane-w', `${W * k}px`);
      css?.setProperty('--plane-h', `${H * k}px`);
      css?.setProperty('--plane-x', `${left}px`);
      css?.setProperty('--plane-y', `${top}px`);
      // Taken from the full height, so the cards keep their width as the bars come and go.
      css?.setProperty('--cloth-w', `${fit(size.h).left}px`);
    };
    const glide = (now: number) => {
      const to = seen();
      view = easeHeight(view, to, Math.max(8, now - then));
      then = now;
      raf = view === to ? 0 : requestAnimationFrame(glide);
      place();
      paint();
    };
    const onBars = () => {
      if (raf || !size.h || seen() === view) return;
      then = performance.now();
      raf = requestAnimationFrame(glide);
    };
    const resize = () => {
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      size = { w, h };
      cloth = '';
      view = seen();
      setBox((b) => (b.w === w && b.h === h ? b : size));
      place();
      paint();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    window.addEventListener('resize', onBars);
    window.visualViewport?.addEventListener('resize', onBars);
    // While gliding, the picture is painted on every screen update anyway.
    const off = store.subscribe(() => {
      if (!raf) paint();
    });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onBars);
      window.visualViewport?.removeEventListener('resize', onBars);
      ro.disconnect();
      off();
    };
  }, [assets, foot, shape, sideways, store]);

  // Get the painted scenes ready in the browser's idle moments, a few milliseconds at a time.
  useEffect(() => {
    if (assets.stateRings.length === 0) return;
    const { W, H } = FRAME_SIZE[shape];
    const cv = document.createElement('canvas');
    cv.width = W / 8;
    cv.height = H / 8;
    const c = cv.getContext('2d');
    if (!c) return;
    c.scale(1 / 8, 1 / 8);
    const idle = typeof window.requestIdleCallback === 'function';
    let id = 0;
    let timer = 0;
    let from = store.get();
    let last = from;
    let moved = 0;
    const ready = new Set<number>();
    const later = () => {
      if (idle) id = window.requestIdleCallback(step);
      else timer = window.setTimeout(step, 60);
    };
    const step = () => {
      const now = store.get();
      // Pictures from far back may have been let go to save memory, so check them again.
      if (Math.abs(now - from) > 200) {
        ready.clear();
        from = now;
      }
      if (now !== last) moved = performance.now();
      last = now;
      // Painting ahead costs smoothness, so while the reader scrolls only the next scene is prepared.
      const ahead = performance.now() - moved < 300 ? 90 : 260;
      const frame = SCENE_FRAMES.find((n) => n > now - 30 && n < now + ahead && !ready.has(n));
      if (frame === undefined) {
        timer = window.setTimeout(later, 150);
        return;
      }
      if (warmFrame(c, frame, shape, assets)) ready.add(frame);
      later();
    };
    later();
    return () => {
      if (idle) window.cancelIdleCallback(id);
      window.clearTimeout(timer);
    };
  }, [assets, shape, store]);

  // Scroll position to frame number.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const keep = store.get();
    const proxy = { p: 0 };
    const root = document.documentElement;
    // Declared first: when the page opens partway down, GSAP calls onUpdate before gsap.to() returns.
    let st: ScrollTrigger | undefined;
    const flag = () => {
      const past = !!st && st.scroll() > st.end + 1;
      root.dataset.film = past ? 'done' : store.get() >= RAIL_RANGE.from ? 'stage' : 'intro';
    };
    const tween = gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: el,
        start: 'top top',
        // The distance the stage stays pinned, which does not depend on the browser bars.
        end: () => `+=${el.offsetHeight - (stage.current?.offsetHeight ?? window.innerHeight)}`,
        scrub: 0.6,
        onLeave: () => flag(),
        onEnterBack: () => flag(),
      },
      onUpdate: () => {
        store.set(frameAt(proxy.p, segments));
        flag();
      },
    });
    st = tween.scrollTrigger;
    goTo.current = (frame) => {
      if (!st) return;
      const y = st.start + progressOf(frame, segments) * (st.end - st.start);
      window.scrollTo({ top: Math.ceil(y), behavior: 'instant' });
      // The page-wide update re-reads the scroll position; st.update() would use a remembered one.
      ScrollTrigger.update();
      // Land straight away instead of racing through every frame in between.
      st.getTween()?.progress(1);
    };
    // A new pacing changes the page height; stay on the same picture.
    if (keep > 0) goTo.current(keep);
    flag();
    // Turning the phone changes the page's height; stay on the same picture, or the same distance
    // past the film.
    let width = window.innerWidth;
    let timer = 0;
    let held = { frame: 0, past: 0 };
    const high = () => stage.current?.offsetHeight ?? window.innerHeight;
    let tall = high();
    // The browser moves the page before it reports the turn, so the last place is noted as it goes.
    let y = window.scrollY;
    const onScroll = () => {
      if (!timer && window.innerWidth === width) y = window.scrollY;
    };
    const onTurn = () => {
      if (!st || window.innerWidth === width) return;
      width = window.innerWidth;
      if (!timer) held = { frame: store.get(), past: y - st.end };
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        ScrollTrigger.refresh();
        timer = 0;
        if (!st) return;
        // Until the film has left the screen, `past` is a share of its height; then a distance.
        const { past } = held;
        const now = high();
        const top = st.end + (past < tall ? (past / tall) * now : now + past - tall);
        tall = now;
        if (past > 0) window.scrollTo({ top, behavior: 'instant' });
        else if (held.frame > 0) goTo.current(held.frame);
      }, 250);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onTurn);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onTurn);
      window.clearTimeout(timer);
      st?.kill();
      tween.kill();
      goTo.current = () => undefined;
      delete root.dataset.film;
    };
  }, [segments, store]);

  // Review links: /film?frame=412&pacing=guide
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const asked = q.get('pacing');
    if (asked === 'guide' || asked === 'roomier') setPacing(asked);
    const f = Number(q.get('frame'));
    if (!Number.isInteger(f) || f <= 0 || f > LAST_FRAME) return;
    const id = window.setTimeout(() => goTo.current(f), 120);
    return () => window.clearTimeout(id);
  }, []);

  // Wide screens too narrow for the picture lose its sides, so the product cards move off it.
  const { W, H } = FRAME_SIZE[shape];
  const whole = fitPicture(box.w, box.h, W, H);
  const cropped = shape === 'landscape' && !sideways && whole.left < -0.045 * W * whole.k;
  const value = useMemo(
    () => ({ store, data, shape, cropped, sideways, mode: 'film' as const, jump }),
    [store, data, shape, cropped, sideways, jump],
  );

  return (
    <FilmProvider value={value}>
      <section
        ref={wrap}
        data-scroll-film
        aria-label={t('The journey of your packs, from field to door', 'खेत से घर तक आपके पैकेट का सफ़र')}
        className="relative"
        style={{ height: `${totalVh(segments) + 100}vh` }}
      >
        {/* As tall as the screen gets once a phone's browser bars slide away, so no strip is left bare. */}
        <div ref={stage} className="sticky top-0 h-screen overflow-hidden bg-neel-900">
          <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
          <FilmOverlays onSkip={skipFilm} />
          <JourneyRail onSkip={skipFilm} />
          {data.preview && <ReviewBar store={store} pacing={pacing} onPacing={setPacing} />}
        </div>
      </section>
    </FilmProvider>
  );
}

/** Review page only: which frame is on screen, and which scroll length is in use. */
function ReviewBar({
  store,
  pacing,
  onPacing,
}: {
  store: FilmStore;
  pacing: PacingId;
  onPacing: (p: PacingId) => void;
}) {
  const { t } = useLocale();
  const frame = useFilmFrame(store, (f) => f);
  const chapter = CHAPTERS[chapterIndexAt(frame)];
  return (
    <div
      data-review-bar
      className="film-dock absolute inset-x-0 bottom-0 z-40 flex h-9 film-s:h-7 items-center gap-3 bg-neel-950 px-3 text-[13px] text-neel-100"
    >
      <span className="font-semibold text-haldi-400 tabular-nums">
        {String(frame).padStart(4, '0')}
      </span>
      <span className="min-w-0 flex-1 truncate">
        {chapter ? t(chapter.titleEn, chapter.titleHi) : ''}
      </span>
      <span role="group" aria-label={t('Pacing', 'गति')} className="flex h-full items-center gap-1">
        {(
          [
            ['roomier', t('Roomier', 'धीमी')],
            ['guide', t('Guide pacing', 'गाइड गति')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={pacing === id}
            onClick={() => onPacing(id)}
            className={`h-7 rounded px-2.5 film-s:h-6 ${pacing === id ? 'bg-haldi-500 font-semibold text-neel-950' : 'text-neel-100 hover:text-white'}`}
          >
            {label}
          </button>
        ))}
      </span>
      <span className="hidden text-neel-200 md:inline">
        {t('Illustrated look, for review', 'चित्र शैली, समीक्षा के लिए')}
      </span>
    </div>
  );
}
