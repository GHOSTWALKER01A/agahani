/**
 * Every timing in the Agahani scroll film, in frame numbers (0000-0791).
 * Source: "Agahani scroll film: frame-by-frame choreography and production guide", 11 Dec 2026.
 * Scroll length per frame lives in PACING; changing it never moves a picture or an overlay.
 */
export const FRAME_COUNT = 792;
export const LAST_FRAME = FRAME_COUNT - 1;

/** Frames that are always loaded and must land exactly: chapter joins and reading holds. */
export const KEY_FRAMES = [0, 71, 203, 287, 419, 515, 587, 600, 645, 707, 791] as const;

export interface Chapter {
  id: string;
  from: number;
  to: number;
  titleEn: string;
  titleHi: string;
  /** Most complete picture in the chapter, used for the reduced-motion version. */
  still: number;
}

export const CHAPTERS: Chapter[] = [
  { id: 'tap', from: 0, to: 71, still: 0, titleEn: 'Tap to begin', titleHi: 'ऑर्डर से शुरुआत' },
  { id: 'fields', from: 72, to: 203, still: 170, titleEn: 'The fields', titleHi: 'खेत' },
  {
    id: 'collect',
    from: 204,
    to: 287,
    still: 272,
    titleEn: 'Weighbridge and road',
    titleHi: 'तौल और सड़क',
  },
  {
    id: 'mill',
    from: 288,
    to: 419,
    still: 390,
    titleEn: 'The mill and seven katoris',
    titleHi: 'मिल और सात कटोरियां',
  },
  { id: 'lab', from: 420, to: 515, still: 460, titleEn: 'The lab', titleHi: 'लैब' },
  { id: 'pour', from: 516, to: 587, still: 573, titleEn: 'Tube to pouch', titleHi: 'पैकिंग' },
  {
    id: 'pouch',
    from: 588,
    to: 707,
    still: 600,
    titleEn: 'Know your pack',
    titleHi: 'अपने पैकेट को जानें',
  },
  { id: 'door', from: 708, to: 791, still: 765, titleEn: 'To your door', titleHi: 'आपके घर तक' },
];

export interface RailStep {
  id: string;
  at: number;
  en: string;
  hi: string;
}

export const RAIL_RANGE = { from: 25, to: 791 } as const;

export const RAIL: RailStep[] = [
  { id: 'harvest', at: 72, en: 'Harvest', hi: 'कटाई' },
  { id: 'collect', at: 204, en: 'Collect', hi: 'संग्रह' },
  { id: 'check', at: 288, en: 'Check', hi: 'जांच' },
  { id: 'mill', at: 321, en: 'Mill', hi: 'पिसाई' },
  { id: 'pack-lab', at: 420, en: 'Pack & Lab', hi: 'पैक और लैब' },
  { id: 'to-you', at: 708, en: 'To you', hi: 'आप तक' },
];

export type OverlayId =
  | 'manifesto'
  | 'farmer-ramnath'
  | 'farmer-sunita'
  | 'farmer-kavita'
  | 'counters'
  | 'weighbridge'
  | 'farmer-share'
  | 'map-labels'
  | 'intake-gate'
  | 'sieve-spec'
  | 'process-chips'
  | 'products'
  | 'lab-title'
  | 'lab-cards'
  | 'held-back'
  | 'nutrition'
  | 'sealed-dated'
  | 'artist-credit'
  | 'pins-front'
  | 'pins-back'
  | 'pouch-row'
  | 'store-chip'
  | 'delivery'
  | 'delivered'
  | 'end';

export interface OverlayTiming {
  id: OverlayId;
  from: number;
  to: number;
  side?: 'left' | 'right';
}

export const OVERLAYS: OverlayTiming[] = [
  { id: 'manifesto', from: 0, to: 17, side: 'left' },
  { id: 'farmer-ramnath', from: 72, to: 95, side: 'right' },
  { id: 'farmer-sunita', from: 109, to: 140, side: 'right' },
  { id: 'farmer-kavita', from: 153, to: 190, side: 'right' },
  { id: 'counters', from: 191, to: 203 },
  { id: 'weighbridge', from: 204, to: 225, side: 'left' },
  { id: 'farmer-share', from: 226, to: 245, side: 'left' },
  { id: 'map-labels', from: 256, to: 287 },
  { id: 'intake-gate', from: 288, to: 300, side: 'left' },
  { id: 'sieve-spec', from: 301, to: 320, side: 'left' },
  { id: 'process-chips', from: 321, to: 345, side: 'left' },
  { id: 'products', from: 376, to: 405 },
  { id: 'lab-title', from: 420, to: 440, side: 'right' },
  { id: 'lab-cards', from: 441, to: 480, side: 'right' },
  { id: 'held-back', from: 481, to: 500, side: 'right' },
  { id: 'nutrition', from: 501, to: 515, side: 'right' },
  { id: 'sealed-dated', from: 516, to: 555, side: 'left' },
  { id: 'artist-credit', from: 588, to: 599 },
  { id: 'pins-front', from: 600, to: 600 },
  { id: 'pins-back', from: 645, to: 645 },
  { id: 'pouch-row', from: 690, to: 707 },
  { id: 'store-chip', from: 708, to: 720, side: 'left' },
  { id: 'delivery', from: 721, to: 765, side: 'left' },
  { id: 'delivered', from: 766, to: 790, side: 'right' },
  { id: 'end', from: 791, to: 791 },
];

/** Stars are shown only when a product has at least this many real reviews. */
export const MIN_REVIEWS_FOR_STARS = 20;

export interface Segment {
  from: number;
  to: number;
  /** Scroll length in vh. */
  vh: number;
}

export type PacingId = 'guide' | 'roomier';

/**
 * `guide` is the table from the production guide, unchanged (2,500 vh).
 * `roomier` keeps every frame number and gives more scroll to the overlays a single phone
 * swipe (about 60 vh) would otherwise carry straight past.
 */
export const PACING: Record<PacingId, Segment[]> = {
  guide: [
    { from: 0, to: 71, vh: 200 },
    { from: 72, to: 203, vh: 400 },
    { from: 204, to: 287, vh: 250 },
    { from: 288, to: 375, vh: 220 },
    { from: 376, to: 405, vh: 150 },
    { from: 406, to: 419, vh: 30 },
    { from: 420, to: 515, vh: 300 },
    { from: 516, to: 587, vh: 200 },
    { from: 588, to: 600, vh: 40 },
    { from: 600, to: 600, vh: 60 },
    { from: 601, to: 645, vh: 60 },
    { from: 645, to: 645, vh: 100 },
    { from: 646, to: 707, vh: 140 },
    { from: 708, to: 791, vh: 250 },
    { from: 791, to: 791, vh: 100 },
  ],
  roomier: [
    { from: 0, to: 17, vh: 70 },
    { from: 18, to: 71, vh: 150 },
    { from: 72, to: 190, vh: 360 },
    { from: 191, to: 203, vh: 90 },
    { from: 204, to: 225, vh: 100 },
    { from: 226, to: 245, vh: 90 },
    { from: 246, to: 287, vh: 130 },
    { from: 288, to: 300, vh: 70 },
    { from: 301, to: 320, vh: 75 },
    { from: 321, to: 345, vh: 160 },
    { from: 346, to: 375, vh: 75 },
    { from: 376, to: 405, vh: 200 },
    { from: 406, to: 419, vh: 35 },
    { from: 420, to: 440, vh: 75 },
    { from: 441, to: 480, vh: 240 },
    { from: 481, to: 500, vh: 100 },
    { from: 501, to: 515, vh: 80 },
    { from: 516, to: 587, vh: 200 },
    { from: 588, to: 599, vh: 75 },
    { from: 600, to: 600, vh: 90 },
    { from: 601, to: 644, vh: 65 },
    { from: 645, to: 645, vh: 160 },
    { from: 646, to: 689, vh: 90 },
    { from: 690, to: 707, vh: 80 },
    { from: 708, to: 720, vh: 75 },
    { from: 721, to: 791, vh: 215 },
    { from: 791, to: 791, vh: 100 },
  ],
};

/** Pacing the film uses. Roomier was chosen on 23 Dec 2026 after reviewing the animatic. */
export const FILM_PACING: PacingId = 'roomier';

export function totalVh(segments: Segment[]): number {
  return segments.reduce((sum, s) => sum + s.vh, 0);
}

/** Scroll progress (0-1 across the whole film) to a frame number. */
export function frameAt(progress: number, segments: Segment[] = PACING[FILM_PACING]): number {
  let vh = Math.min(1, Math.max(0, progress)) * totalVh(segments);
  for (const s of segments) {
    if (vh <= s.vh) return Math.round(s.from + (s.to - s.from) * (vh / s.vh));
    vh -= s.vh;
  }
  return LAST_FRAME;
}

/** Scroll progress at which a frame is on screen; reading holds return their middle. */
export function progressOf(frame: number, segments: Segment[] = PACING[FILM_PACING]): number {
  const total = totalVh(segments);
  let before = 0;
  let found = 0;
  for (const s of segments) {
    if (s.from === s.to && s.from === frame) return (before + s.vh / 2) / total;
    if (frame >= s.from && frame <= s.to) {
      const t = s.to === s.from ? 0.5 : (frame - s.from) / (s.to - s.from);
      // Step just inside the segment so a chapter start never rounds back to the previous chapter.
      const inside = Math.min(s.vh - 0.05, Math.max(0.05, t * s.vh));
      found = (before + inside) / total;
    }
    before += s.vh;
  }
  return found;
}

/** Scroll length, in vh, for which a frame range stays on screen. */
export function rangeVh(from: number, to: number, segments: Segment[]): number {
  let sum = 0;
  for (const s of segments) {
    const a = Math.max(from, s.from);
    const b = Math.min(to, s.to);
    if (a > b) continue;
    if (s.from === s.to) {
      sum += s.vh;
      continue;
    }
    const perFrame = s.vh / (s.to - s.from);
    const lo = Math.max(s.from, a - 0.5);
    const hi = Math.min(s.to, b + 0.5);
    sum += (hi - lo) * perFrame;
  }
  return sum;
}

export function chapterIndexAt(frame: number): number {
  const i = CHAPTERS.findIndex((c) => frame >= c.from && frame <= c.to);
  return i === -1 ? CHAPTERS.length - 1 : i;
}

export function railStepAt(frame: number): number {
  let active = -1;
  RAIL.forEach((r, i) => {
    if (frame >= r.at) active = i;
  });
  return active;
}

/** Splits an overlay's frames evenly between its items (lab cards, process chips). */
export function itemAt(frame: number, id: OverlayId, count: number): number {
  const o = OVERLAYS.find((x) => x.id === id);
  if (!o || count < 1) return 0;
  const t = (frame - o.from) / (o.to - o.from + 1);
  return Math.min(count - 1, Math.max(0, Math.floor(t * count)));
}
