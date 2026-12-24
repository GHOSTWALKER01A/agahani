/** Small drawing toolkit for the film. Every picture is a pure function of the frame number. */
import type { PublicProductSlug } from '@agahani/shared';

export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];
export type MarkKind = 'subject' | 'background' | 'occluder' | 'hold';

export interface FilmAssets {
  /** Rasterised pouch artwork, 640x960 units, filled in once the page has drawn it. */
  packFront: Partial<Record<PublicProductSlug, CanvasImageSource>>;
  packBack: CanvasImageSource | null;
  /** Bihar and Jharkhand outlines as [lng, lat] rings. */
  stateRings: { code: 'BR' | 'JH'; ring: Pt[] }[];
}

export const EMPTY_ASSETS: FilmAssets = { packFront: {}, packBack: null, stateRings: [] };

export interface Stage {
  c: Ctx;
  /** Virtual frame size: 1600x900 on desktop, 720x1280 on phones. */
  W: number;
  H: number;
  /** Portrait composition. */
  P: boolean;
  f: number;
  assets: FilmAssets;
  /** Reports a tracked point so the frame check can measure movement between frames. */
  mark?: (id: string, x: number, y: number, kind: MarkKind) => void;
}

export const FRAME_SIZE = {
  landscape: { W: 1600, H: 900 },
  portrait: { W: 720, H: 1280 },
} as const;

export const K = {
  ink: '#1B1F3A',
  neel: '#1F2E5A',
  neelD: '#141D3B',
  neelM: '#2A3B6B',
  neelL: '#93A3C9',
  haldi: '#E0A21B',
  haldiL: '#F4D98A',
  haldiM: '#E9B53E',
  sindoor: '#C2321E',
  sindoorD: '#9C2716',
  dhaan: '#2F6B3A',
  dhaanL: '#6E9A4B',
  paper: '#FAF8F4',
  paperD: '#F3EFE7',
  linen: '#E9DDC5',
  earth: '#B98556',
  earthD: '#8F6239',
  mud: '#C79A6B',
  steel: '#C9CED6',
  steelD: '#8A93A3',
  skin: '#8C5A3A',
  skinL: '#A9714A',
  wood: '#8A5A33',
  woodD: '#5E3B20',
} as const;

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (f: number, a: number, b: number) => clamp((f - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const ease = (f: number, a: number, b: number) => smooth(seg(f, a, b));
/**
 * For long moves in few frames: a short start and stop with a steady middle. `r` is the share of the
 * move spent on each; its fastest frame is 1 / (1 - r) times the average, against 1.5 for `ease`.
 */
export const glide = (f: number, a: number, b: number, r = 0.22) => {
  const t = seg(f, a, b);
  const v = 1 / (1 - r);
  if (t < r) return (v * t * t) / (2 * r);
  if (t > 1 - r) return 1 - (v * (1 - t) * (1 - t)) / (2 * r);
  return v * (t - r / 2);
};
export const easeIn = (t: number) => t * t;
/** Repeatable pseudo-random number in 0-1 for an index. */
export const rnd = (n: number, salt = 0) => {
  const x = Math.sin(n * 127.1 + salt * 311.7 + 74.7) * 43758.5453;
  return x - Math.floor(x);
};
export const mod = (a: number, n: number) => ((a % n) + n) % n;

const parsed = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  let v = parsed.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    parsed.set(hex, v);
  }
  return v;
}
export function mix(a: string, b: string, t: number): string {
  const A = rgb(a);
  const B = rgb(b);
  const h = (i: 0 | 1 | 2) =>
    Math.round(lerp(A[i], B[i], clamp(t)))
      .toString(16)
      .padStart(2, '0');
  return `#${h(0)}${h(1)}${h(2)}`;
}
export function alpha(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${clamp(a).toFixed(3)})`;
}

/* ---------- layers and sprites ---------- */

function makeLayer(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return cv;
}

/** When `prepare` has to stop starting new pictures. Normal drawing has no limit. */
let deadline = Infinity;
let started = false;
let missing = false;
/** Above 0 while a picture is being painted, so the smaller pictures inside it are never left out. */
let painting = 0;
function mayPaint() {
  if (painting > 0 || !started || performance.now() < deadline) {
    started = true;
    return true;
  }
  missing = true;
  return false;
}
function paintLayer(cv: HTMLCanvasElement, res: number, draw: (c: Ctx) => void) {
  const c = cv.getContext('2d') as Ctx;
  c.scale(res, res);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  painting++;
  try {
    draw(c);
  } finally {
    painting--;
  }
  return cv;
}

const SPRITE_RES = 1.5;
const sprites = new Map<string, HTMLCanvasElement>();
/** Draws once, then reuses the picture. */
export function sprite(key: string, w: number, h: number, draw: (c: Ctx) => void) {
  let cv = sprites.get(key);
  if (!cv) {
    if (!mayPaint()) return makeLayer(1, 1);
    cv = makeLayer(Math.ceil(w * SPRITE_RES), Math.ceil(h * SPRITE_RES));
    sprites.set(key, paintLayer(cv, SPRITE_RES, draw));
  }
  return cv;
}

const plates = new Map<string, HTMLCanvasElement>();
let plateArea = 0;
/** About 160 MB. The least recently used plates are dropped beyond this. */
const PLATE_LIMIT = 40e6;
/** Like `sprite`, for large still parts of a scene. The oldest ones are let go when memory fills. */
export function plate(key: string, w: number, h: number, res: number, draw: (c: Ctx) => void) {
  let cv = plates.get(key);
  if (cv) {
    plates.delete(key);
  } else {
    if (!mayPaint()) return makeLayer(1, 1);
    cv = paintLayer(makeLayer(Math.ceil(w * res), Math.ceil(h * res)), res, draw);
    plateArea += cv.width * cv.height;
  }
  plates.set(key, cv);
  for (const [old, o] of plates) {
    if (plateArea <= PLATE_LIMIT || old === key) break;
    plateArea -= o.width * o.height;
    plates.delete(old);
    o.width = 0;
  }
  return cv;
}

/**
 * Paints missing pictures for a few milliseconds, always at least one. Returns true once `draw` has
 * all it needs, so a page can get scenes ready in small steps before anyone scrolls to them.
 */
export function prepare(draw: () => void): boolean {
  deadline = performance.now() + 5;
  started = false;
  missing = false;
  try {
    draw();
  } finally {
    deadline = Infinity;
  }
  return !missing;
}

/** Forgets cached pictures, so ones drawn before the fonts or pack artwork arrived are redrawn. */
export function clearSprites() {
  sprites.clear();
}

const groups: HTMLCanvasElement[] = [];
let depth = 0;
/**
 * Draws into a separate full-size layer and lays it down in one go, so overlapping shapes fade as a
 * single picture. `trim` can cut the layer first, for example with a soft circle.
 */
export function group(s: Stage, a: number, draw: (inner: Stage) => void, trim?: (c: Ctx) => void) {
  if (a <= 0.003) return;
  if (a >= 1 && !trim) {
    draw(s);
    return;
  }
  const t = s.c.getTransform();
  const k = Math.hypot(t.a, t.b);
  const w = Math.max(1, Math.ceil(s.W * k));
  const h = Math.max(1, Math.ceil(s.H * k));
  let cv = groups[depth];
  if (!cv || cv.width !== w || cv.height !== h) {
    cv = makeLayer(w, h);
    groups[depth] = cv;
  }
  const c = cv.getContext('2d') as Ctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, w, h);
  c.setTransform(k, 0, 0, k, 0, 0);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  depth++;
  c.save();
  // Tracked points are reported in frame units, whatever the layer's own transform is.
  const report = s.mark;
  const mark: Stage['mark'] =
    report &&
    ((id, x, y, kind) => {
      const m = c.getTransform();
      report(id, (m.a * x + m.c * y + m.e) / k, (m.b * x + m.d * y + m.f) / k, kind);
    });
  draw({ ...s, c, mark });
  c.restore();
  depth--;
  if (trim) {
    c.globalCompositeOperation = 'destination-in';
    trim(c);
    c.globalCompositeOperation = 'source-over';
  }
  faded(s.c, a, () => s.c.drawImage(cv, 0, 0, w / k, h / k));
}

export function at(c: Ctx, x: number, y: number, scale: number, rot: number, draw: () => void) {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  if (scale !== 1) c.scale(scale, scale);
  draw();
  c.restore();
}

export function faded(c: Ctx, a: number, draw: () => void) {
  if (a <= 0.003) return;
  c.save();
  c.globalAlpha *= clamp(a);
  draw();
  c.restore();
}

/* ---------- shapes ---------- */

export function poly(c: Ctx, pts: Pt[], close = true) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
}
export function fillStroke(c: Ctx, fill: string | null, stroke: string | null = K.ink, lw = 3) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
}
export function ell(c: Ctx, x: number, y: number, rx: number, ry = rx, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU);
}
export function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  c.beginPath();
  c.moveTo(x + q, y);
  c.arcTo(x + w, y, x + w, y + h, q);
  c.arcTo(x + w, y + h, x, y + h, q);
  c.arcTo(x, y + h, x, y, q);
  c.arcTo(x, y, x + w, y, q);
  c.closePath();
}
export function line(c: Ctx, x1: number, y1: number, x2: number, y2: number, col: string, lw = 3) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = col;
  c.lineWidth = lw;
  c.stroke();
}
export function glow(c: Ctx, x: number, y: number, r: number, col: string, a: number) {
  if (a <= 0 || r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(col, a));
  g.addColorStop(0.45, alpha(col, a * 0.45));
  g.addColorStop(1, alpha(col, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Kachni: the fine parallel lines that fill Madhubani outlines. */
export function kachni(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  step: number,
  col: string,
  lw = 1.2,
) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.beginPath();
  for (let i = -h; i < w; i += step) {
    c.moveTo(x + i, y + h);
    c.lineTo(x + i + h, y);
  }
  c.strokeStyle = col;
  c.lineWidth = lw;
  c.stroke();
  c.restore();
}

/** Double-line border with kachni hatching and a fish every few steps. */
export function mithilaFrame(c: Ctx, x: number, y: number, w: number, h: number, t: number) {
  const col = K.haldi;
  for (const [bx, by, bw, bh] of [
    [x, y, w, t],
    [x, y + h - t, w, t],
    [x, y + t, t, h - t * 2],
    [x + w - t, y + t, t, h - t * 2],
  ] as const) {
    c.fillStyle = K.neel;
    c.fillRect(bx, by, bw, bh);
    kachni(c, bx + 3, by + 3, bw - 6, bh - 6, t * 0.42, alpha(col, 0.75), 1.4);
    c.strokeStyle = col;
    c.lineWidth = 2;
    c.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);
  }
  for (const [px, py] of [
    [x, y],
    [x + w - t, y],
    [x, y + h - t],
    [x + w - t, y + h - t],
  ] as const) {
    c.fillStyle = K.sindoor;
    c.fillRect(px, py, t, t);
    ell(c, px + t / 2, py + t / 2, t * 0.32);
    fillStroke(c, col, K.neelD, 1.5);
    ell(c, px + t / 2, py + t / 2, t * 0.12);
    fillStroke(c, K.sindoor, null);
  }
}
