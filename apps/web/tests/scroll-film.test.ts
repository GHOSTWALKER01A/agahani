import assert from 'node:assert/strict';
import Module from 'node:module';
import path from 'node:path';
import test from 'node:test';

// Resolve Next `@/*` path aliases to `.test-dist/src/*` before importing tested modules.
const compiledSrcRoot = path.resolve(__dirname, '..', 'src');
type Resolve = (request: string, parent: unknown, isMain: boolean, options?: unknown) => string;
const moduleApi = Module as unknown as { _resolveFilename: Resolve };
const original = moduleApi._resolveFilename;
moduleApi._resolveFilename = function (request, parent, isMain, options) {
  const target = request.startsWith('@/') ? path.join(compiledSrcRoot, request.slice(2)) : request;
  return original.call(this, target, parent, isMain, options);
};

/* eslint-disable @typescript-eslint/no-require-imports */
const film =
  require('@/features/scroll-film/scrollFilm.config') as typeof import('@/features/scroll-film/scrollFilm.config');
const { COPY } =
  require('@/features/scroll-film/film-copy') as typeof import('@/features/scroll-film/film-copy');
const { buildFilmData, initials, shortLimit } =
  require('@/features/scroll-film/film-data') as typeof import('@/features/scroll-film/film-data');
const { SIDEWAYS, easeHeight, fitBeside, fitPicture, visibleHeight } =
  require('@/features/scroll-film/stage-fit') as typeof import('@/features/scroll-film/stage-fit');
const { PACK_CALLOUTS } =
  require('@/features/packaging/packaging.data') as typeof import('@/features/packaging/packaging.data');
const { GI_AUTHORISED } = require('@/core/config/site') as typeof import('@/core/config/site');
const { FALLBACK_FARMER_STORIES, FALLBACK_LAB_REPORTS, FALLBACK_NETWORK, FALLBACK_REVIEWS } =
  require('@/features/hero/fallbacks.data') as typeof import('@/features/hero/fallbacks.data');

const NOTHING = {
  stories: null,
  network: null,
  products: null,
  reports: null,
  reviews: null,
  stores: null,
  zones: [null, null],
};
const PACINGS = ['guide', 'roomier'] as const;

test('chapters cover frames 0-791 once each, in order', () => {
  let next = 0;
  for (const c of film.CHAPTERS) {
    assert.equal(c.from, next, c.id);
    assert.ok(c.still >= c.from && c.still <= c.to, `${c.id} still is inside the chapter`);
    next = c.to + 1;
  }
  assert.equal(next, film.FRAME_COUNT);
});

test('guide pacing matches the production guide: 2,500 vh by chapter, plus the end slate', () => {
  const guide = film.PACING.guide;
  const sum = (from: number, to: number) =>
    guide
      .filter((s) => s.from >= from && s.to <= to && s.from !== 791)
      .reduce((a, s) => a + s.vh, 0);
  assert.deepEqual(
    film.CHAPTERS.map((c) => sum(c.from, c.to)),
    [200, 400, 250, 400, 300, 200, 400, 250],
  );
  assert.equal(film.totalVh(guide), 2500);
});

test('every frame is reachable, scrolling never runs backwards, and jumps land exactly', () => {
  for (const id of PACINGS) {
    const segments = film.PACING[id];
    const seen = new Set<number>();
    let last = 0;
    for (let i = 0; i <= 60_000; i++) {
      const f = film.frameAt(i / 60_000, segments);
      assert.ok(f === last || f === last + 1, `${id}: ${last} to ${f}`);
      seen.add(f);
      last = f;
    }
    assert.equal(seen.size, film.FRAME_COUNT, id);
    for (let f = 0; f < film.FRAME_COUNT; f++) {
      assert.equal(film.frameAt(film.progressOf(f, segments), segments), f, `${id} frame ${f}`);
    }
  }
});

test('overlays stay in order, never overlap and never cross a chapter join', () => {
  let end = -1;
  for (const o of film.OVERLAYS) {
    assert.ok(o.from > end && o.to >= o.from, o.id);
    assert.equal(film.chapterIndexAt(o.from), film.chapterIndexAt(o.to), `${o.id} crosses a join`);
    end = o.to;
  }
  assert.equal(end, film.LAST_FRAME);
});

test('roomier pacing keeps every overlay at guide length or longer, within 3 vh', () => {
  for (const o of film.OVERLAYS) {
    const guide = film.rangeVh(o.from, o.to, film.PACING.guide);
    const roomier = film.rangeVh(o.from, o.to, film.PACING.roomier);
    assert.ok(roomier >= guide - 3, `${o.id}: ${guide.toFixed(0)} to ${roomier.toFixed(0)} vh`);
  }
});

test('the film uses roomier pacing, and every card outlasts one phone swipe', () => {
  assert.equal(film.FILM_PACING, 'roomier');
  const swipe = 60;
  for (const o of film.OVERLAYS) {
    const vh = film.rangeVh(o.from, o.to, film.PACING[film.FILM_PACING]);
    assert.ok(vh >= swipe, `${o.id}: ${vh.toFixed(0)} vh`);
  }
});

test('film wording has both languages, no banned claims and no GI names before registration', () => {
  const banned = /\b(fresh\w*|pure|natural|chemical[- ]free|best|organic|healthy)\b/i;
  const bannedHi = /ताज़|ताज़|ताजा|शुद्ध|प्राकृतिक|जैविक|केमिकल|सेहतमंद/;
  const gi = /katarni|mithila makhana|कतरनी|मिथिला मखाना/i;
  for (const [key, line] of Object.entries(COPY)) {
    assert.ok(line.en.trim() && line.hi.trim(), key);
    assert.doesNotMatch(line.en, banned, key);
    assert.doesNotMatch(line.hi, bannedHi, key);
    if (!GI_AUTHORISED) assert.doesNotMatch(`${line.en} ${line.hi}`, gi, key);
  }
  for (const pin of PACK_CALLOUTS) {
    // "Best before" is the legal name of the date, not a claim.
    const text = `${pin.titleEn} ${pin.noteEn}`.replace(/best before/gi, '');
    assert.doesNotMatch(text, banned, `pin ${pin.num}`);
  }
});

test('the published film shows nothing in place of missing data', () => {
  const data = buildFilmData(NOTHING, false);
  assert.deepEqual(data.farmers, {});
  assert.deepEqual(data.products, []);
  assert.deepEqual(data.lab, []);
  for (const key of [
    'network',
    'sieve',
    'broken',
    'held',
    'store',
    'delivery',
    'reviews',
  ] as const) {
    assert.equal(data[key], null, key);
  }
});

test('the review page fills gaps with examples and marks every one as a sample', () => {
  const data = buildFilmData(NOTHING, true);
  assert.equal(Object.keys(data.farmers).length, 3);
  assert.equal(data.products.length, 7);
  assert.equal(data.lab.length, 4);
  const parts = [
    ...Object.values(data.farmers),
    ...data.products,
    ...data.lab,
    data.network,
    data.sieve,
    data.broken,
    data.held,
    data.store,
    data.delivery,
    data.reviews,
  ];
  for (const p of parts) assert.equal(p?.sample, true, JSON.stringify(p)?.slice(0, 80));
  assert.ok(data.products.every((p) => p.stars === null && p.mrp >= p.price));
});

test('live data replaces the examples, and a withdrawn farmer disappears', () => {
  const stories = FALLBACK_FARMER_STORIES.filter((s) => !s.slug.startsWith('sunita-'));
  const data = buildFilmData(
    { ...NOTHING, stories, network: FALLBACK_NETWORK, reports: FALLBACK_LAB_REPORTS },
    false,
  );
  assert.deepEqual(Object.keys(data.farmers), ['ramnath', 'kavita']);
  assert.equal(data.farmers.ramnath?.sample, false);
  assert.equal(data.network?.sample, false);
  assert.ok(data.lab.every((l) => l.sample === false && l.rows.length <= 5));
  // The held-back batch must be a different one from the batch on sale.
  assert.ok(data.held && data.held.batch !== data.held.retest?.batch);
});

test('stars need 20 reviews of that product', () => {
  const base = FALLBACK_REVIEWS.items[0];
  assert.ok(base);
  const reviews = (n: number) => ({
    summary: FALLBACK_REVIEWS.summary,
    items: Array.from({ length: n }, (_, i) => ({
      ...base,
      id: `r${i}`,
      productSlug: 'sattu' as const,
      rating: 4,
    })),
  });
  const stars = (n: number) =>
    buildFilmData({ ...NOTHING, reviews: reviews(n) }, true).products.find(
      (p) => p.slug === 'sattu',
    )?.stars;
  assert.equal(stars(19), null);
  assert.deepEqual(stars(20), { average: 4, count: 20 });
});

test('company names shorten to initials and lab limits to symbols', () => {
  assert.equal(initials('Bhagalpur Katarni Utpadak Producer Company'), 'BKUPC');
  assert.equal(shortLimit('Max 14.0%'), '≤14%');
  assert.equal(shortLimit('Max 11.5%'), '≤11.5%');
});

test('the picture always covers the visible screen, with and without browser bars', () => {
  for (const [w, h, W, H] of [
    [360, 656, 720, 1280],
    [360, 763, 720, 1280],
    [390, 844, 720, 1280],
    [768, 1024, 720, 1280],
    [1440, 900, 1600, 900],
    [844, 390, 1600, 900],
  ] as const) {
    const { k, left, top } = fitPicture(w, h, W, H);
    assert.ok(left <= 0 && top <= 0, `${w}x${h} starts at the corner`);
    assert.ok(left + W * k >= w - 1e-6 && top + H * k >= h - 1e-6, `${w}x${h} is covered`);
  }
});

test('the picture follows the browser bars but not the keyboard', () => {
  assert.equal(visibleHeight(763, 656), 656); // bars showing
  assert.equal(visibleHeight(763, 656, 720), 720); // bars sliding away under the finger
  assert.equal(visibleHeight(763, 763, 763), 763); // bars gone
  assert.equal(visibleHeight(763, 763, 420), 763); // keyboard open
  assert.equal(visibleHeight(900, 915, 900), 900); // never taller than the stage
  for (const [from, to] of [
    [656, 763],
    [763, 656],
  ] as const) {
    for (const ms of [1000 / 60, 1000 / 20]) {
      let h: number = from;
      let spent = 0;
      while (h !== to && spent < 1000) {
        const next = easeHeight(h, to, ms);
        assert.ok(Math.abs(to - next) < Math.abs(to - h), 'moves closer every step');
        h = next;
        spent += ms;
      }
      assert.ok(spent < 500, `settles within half a second at ${Math.round(1000 / ms)} fps`);
    }
  }
});

test('a phone held sideways shows the whole picture with room for a card beside it', () => {
  for (const [w, h] of [
    [568, 320],
    [640, 304],
    [763, 280],
    [763, 336],
    [844, 340],
    [932, 412],
  ] as const) {
    for (const foot of [0, 28]) {
      const { k, left, top } = fitBeside(w, h, 1600, 900, foot);
      const [right, bottom] = [left + 1600 * k, top + 900 * k];
      assert.ok(Math.abs(right - w) < 1e-6, `${w}x${h} meets the right edge`);
      assert.ok(top >= SIDEWAYS.rail - 1e-6 && bottom <= h - foot + 1e-6, `${w}x${h} is uncut`);
      assert.ok(left >= SIDEWAYS.cloth - 1e-6, `${w}x${h} leaves room for a card`);
    }
  }
});
