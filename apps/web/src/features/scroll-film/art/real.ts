/**
 * Pictures of real things: grain, machines, glass and sacks, rendered from the 3D models in
 * scripts/film-models. They arrive as three sheets, each with an ink version for the scenes that are
 * first drawn as lines and then coloured.
 */
import { type Ctx, at, faded, rr } from './lib';
import { M, isBare, stamp } from './mithila';
import { type PictureId, type Sheet, type Spot, SPOTS } from './real-map';

export type { PictureId } from './real-map';
export type SheetName = Sheet | `${Sheet}-ink`;
export const SHEET_NAMES: SheetName[] = [
  'grain',
  'mill',
  'lab',
  'grain-ink',
  'mill-ink',
  'lab-ink',
];

const sheets = new Map<SheetName, ImageBitmap | HTMLImageElement>();
export function setSheet(name: SheetName, picture: ImageBitmap | HTMLImageElement) {
  sheets.set(name, picture);
}
/** Part of a cache key: pictures drawn before the sheets came are redrawn afterwards. */
export const sheetTag = () => (sheets.size === SHEET_NAMES.length ? '' : `:${sheets.size}`);

/** Width of the full-size sheets. The ink ones are smaller, to save memory. */
const SHEET_WIDTH = 2048;
/** A sheet and the part of it that holds one picture, or null while it is still loading. */
export function cut(id: PictureId) {
  const [sheet, x, y, w, h]: Spot = SPOTS[id];
  const img = sheets.get(isBare() ? `${sheet}-ink` : sheet);
  if (!img) return null;
  const k = img.width / SHEET_WIDTH;
  return { img, x: x * k, y: y * k, w: w * k, h: h * k };
}

/** Draws a render with its own origin at (x, y); `k` is its scale in frame pixels. */
export function real(
  c: Ctx,
  id: PictureId,
  x: number,
  y: number,
  k = 1,
  o: { rot?: number; flip?: boolean } = {},
) {
  const [, , , , , l, r, t, b]: Spot = SPOTS[id];
  const got = cut(id);
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  c.scale(o.flip ? -k : k, k);
  if (got) {
    c.drawImage(got.img, got.x, got.y, got.w, got.h, -l, -t, l + r, t + b);
  } else {
    // A plain shape holds the place if a sheet is late or cannot be loaded.
    rr(c, -l * 0.8, -t * 0.96, (l + r) * 0.8, t * 0.96, 10);
    c.fillStyle = isBare() ? M.paper : '#B7BCC4';
    c.fill();
  }
  c.restore();
}

/** Soft shadow where something stands. Half width `w`. */
export function shade(c: Ctx, x: number, y: number, w: number, a = 0.42) {
  if (isBare()) return;
  faded(c, a, () => {
    c.save();
    c.translate(x, y);
    c.scale(w / 100, w / 420 + 0.02);
    stamp(c, 'shade', { l: 104, r: 104, t: 104, b: 104 }, 0, 0, 1, (q) => {
      const g = q.createRadialGradient(0, 0, 10, 0, 0, 100);
      g.addColorStop(0, 'rgba(28,16,8,1)');
      g.addColorStop(0.55, 'rgba(28,16,8,0.6)');
      g.addColorStop(1, 'rgba(28,16,8,0)');
      q.fillStyle = g;
      q.fillRect(-104, -104, 208, 208);
    });
    c.restore();
  });
}

/** Warm light behind something that is working. */
export function lit(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  col = '255,206,110',
) {
  if (t <= 0.01 || isBare()) return;
  faded(c, t, () => {
    c.save();
    c.translate(x, y);
    c.scale(w / 100, h / 100);
    stamp(c, `lit-${col}`, { l: 104, r: 104, t: 104, b: 104 }, 0, 0, 1, (q) => {
      const g = q.createRadialGradient(0, 0, 0, 0, 0, 100);
      g.addColorStop(0, `rgba(${col},0.95)`);
      g.addColorStop(0.5, `rgba(${col},0.5)`);
      g.addColorStop(1, `rgba(${col},0)`);
      q.fillStyle = g;
      q.fillRect(-104, -104, 208, 208);
    });
    c.restore();
  });
}

/** Brushed steel or painted metal bar, shaded from its upper edge down. */
export function bar(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  tone: 'steel' | 'wood' = 'steel',
) {
  rr(c, x, y, w, h, Math.min(4, h / 3));
  if (isBare()) {
    c.fillStyle = M.paper;
    c.fill();
    c.strokeStyle = M.ink;
    c.lineWidth = 1.6;
    c.stroke();
    return;
  }
  const g = c.createLinearGradient(0, y, 0, y + h);
  const stops =
    tone === 'steel'
      ? ['#F4F6F8', '#C6CBD1', '#A3A9B1', '#7E858E', '#A9AFB6']
      : ['#D7A871', '#B47F49', '#9B6737', '#7C4E28', '#8F5D32'];
  [0, 0.16, 0.5, 0.86, 1].forEach((p, i) => g.addColorStop(p, stops[i] as string));
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = tone === 'steel' ? 'rgba(52,58,68,0.55)' : 'rgba(62,34,14,0.6)';
  c.lineWidth = 1.2;
  c.stroke();
}

/* ---------- lit figures ---------- */

const SEGMENTS: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
};
/** Seven-segment figures, right-aligned at x, `h` tall. A dot takes no room of its own. */
export function digits(
  c: Ctx,
  value: string,
  x: number,
  y: number,
  h: number,
  on: string,
  off: string,
) {
  const w = h * 0.5;
  const step = w * 1.42;
  const t = h * 0.105;
  const cells: { ch: string; dot: boolean }[] = [];
  for (const ch of value)
    if (ch === '.') (cells[cells.length - 1] as { dot: boolean }).dot = true;
    else cells.push({ ch, dot: false });
  const bars: Record<string, [number, number, number, number]> = {
    a: [t, 0, w - t, 0],
    b: [w, t, w, h / 2 - t],
    c: [w, h / 2 + t, w, h - t],
    d: [t, h, w - t, h],
    e: [0, h / 2 + t, 0, h - t],
    f: [0, t, 0, h / 2 - t],
    g: [t, h / 2, w - t, h / 2],
  };
  c.save();
  c.lineCap = 'round';
  c.lineWidth = t * 1.35;
  c.transform(1, 0, -0.09, 1, x - cells.length * step + (step - w) / 2, y);
  cells.forEach(({ ch, dot }, i) => {
    for (const [name, [x1, y1, x2, y2]] of Object.entries(bars)) {
      const lightUp = SEGMENTS[ch]?.includes(name);
      c.strokeStyle = lightUp ? on : off;
      c.beginPath();
      c.moveTo(i * step + x1, y1);
      c.lineTo(i * step + x2, y2);
      c.stroke();
    }
    if (dot) {
      c.fillStyle = on;
      c.beginPath();
      c.arc(i * step + w + step * 0.17, h, t * 0.8, 0, Math.PI * 2);
      c.fill();
    }
  });
  c.restore();
}

/** Gas flame: blue at the root, yellow and orange above. `h` is its height. */
export function flame(c: Ctx, x: number, y: number, w: number, h: number, lean: number) {
  if (isBare()) return;
  at(c, x, y, 1, 0, () => {
    for (const [k, a, b] of [
      [1, 'rgba(255,120,24,0.0)', 'rgba(255,128,28,0.75)'],
      [0.62, 'rgba(255,214,96,0.1)', 'rgba(255,226,130,0.95)'],
    ] as const) {
      const g = c.createLinearGradient(0, 0, 0, -h * k);
      g.addColorStop(0, 'rgba(70,130,255,0.75)');
      g.addColorStop(0.24, b);
      g.addColorStop(1, a);
      c.beginPath();
      c.moveTo(-w * k, 0);
      c.bezierCurveTo(-w * k, -h * 0.5 * k, lean * 0.4, -h * 0.6 * k, lean * k, -h * k);
      c.bezierCurveTo(lean * 0.8, -h * 0.55 * k, w * k, -h * 0.5 * k, w * k, 0);
      c.closePath();
      c.fillStyle = g;
      c.fill();
    }
  });
}
