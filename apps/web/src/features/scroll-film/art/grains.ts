/** Realistic grain: single grains, heaps, falling streams, and the steel katori that holds them. */
import type { PublicProductSlug } from '@agahani/shared';
import { type Ctx, TAU, clamp, ell, faded, lerp, mod, rnd, smooth, sprite } from './lib';
import { M, inked, inside, isBare, stamp } from './mithila';
import { type PictureId, cut, real, sheetTag } from './real';

interface Kind {
  /** Length of one grain at scale 1, and its height as a share of that. */
  len: number;
  high: number;
  /** Length of one grain on the bed picture, in its own pixels. */
  bed: number;
  /** Colour under and between the grains, and of the dust that flour makes. */
  base: string;
  dust: string;
}
const KIND: Record<PublicProductSlug, Kind> = {
  'everyday-rice': { len: 22, high: 0.32, bed: 53, base: '#E6DCC6', dust: '244,238,222' },
  'katarni-rice': { len: 19, high: 0.28, bed: 45, base: '#D8C294', dust: '236,220,180' },
  'chana-dal': { len: 15.5, high: 0.86, bed: 40, base: '#A8691B', dust: '222,170,80' },
  'tur-dal': { len: 13, high: 0.9, bed: 32, base: '#B96514', dust: '226,150,60' },
  makhana: { len: 28, high: 0.96, bed: 78, base: '#D9C7A6', dust: '240,230,210' },
  besan: { len: 7, high: 0.9, bed: 26, base: '#E3BC62', dust: '236,202,120' },
  sattu: { len: 7, high: 0.9, bed: 26, base: '#B98C55', dust: '206,164,110' },
};
export const isFlour = (slug: PublicProductSlug) => slug === 'besan' || slug === 'sattu';

const CELLS = 8;
/** Stamps are drawn at twice their size, so close-ups of falling grain stay sharp. */
const SHARP = 2;

/** One grain. `v` picks one of eight shapes. */
export function bit(
  c: Ctx,
  slug: PublicProductSlug,
  x: number,
  y: number,
  k: number,
  rot: number,
  v: number,
) {
  const g = KIND[slug];
  // A grain fills nine tenths of its cell on the sheet.
  const box = (g.len / 0.88) * SHARP;
  // All eight shapes share one strip: far quicker to prepare than eight small pictures.
  const strip = sprite(
    `bits-${slug}${isBare() ? ':ink' : ''}${sheetTag()}`,
    box * CELLS,
    box,
    (q) => {
      const got = isBare() ? null : cut(`bit-${slug}`);
      if (got) {
        q.imageSmoothingQuality = 'high';
        q.drawImage(got.img, got.x, got.y, got.w, got.h, 0, 0, box * CELLS, box);
        return;
      }
      for (let i = 0; i < CELLS; i++) {
        ell(q, (i + 0.5) * box, box / 2, (g.len * SHARP) / 2, (g.len * g.high * SHARP) / 2);
        inked(q, g.base, 2);
      }
    },
  );
  const cell = strip.width / CELLS;
  const half = (box * k) / SHARP / 2;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.drawImage(
    strip,
    mod(Math.floor(v), CELLS) * cell,
    0,
    cell,
    strip.height,
    -half,
    -half,
    half * 2,
    half * 2,
  );
  c.restore();
}

/** Side of a bed picture at full size. */
const BED = 512;
/**
 * Fills the current clip with a bed of grain. Neighbouring tiles are mirrored so that no seam shows,
 * and loose grains along the joins hide the mirroring.
 */
function bed(
  c: Ctx,
  slug: PublicProductSlug,
  x: number,
  y: number,
  w: number,
  h: number,
  k: number,
) {
  const g = KIND[slug];
  c.fillStyle = isBare() ? M.paper : g.base;
  c.fillRect(x, y, w, h);
  const got = cut(`bed-${slug}`);
  if (!got) return;
  const size = (BED * g.len * k) / g.bed;
  // Joins sit off centre, where symmetry is hardest to notice.
  const [ox, oy] = [x - size * 0.37, y - size * 0.23];
  const cols = Math.ceil((x + w - ox) / size);
  const rows = Math.ceil((y + h - oy) / size);
  c.imageSmoothingQuality = 'high';
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      c.save();
      c.translate(ox + (i + 0.5) * size, oy + (j + 0.5) * size);
      c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1);
      const o = size / 2 + 0.4;
      c.drawImage(got.img, got.x, got.y, got.w, got.h, -o, -o, o * 2, o * 2);
      c.restore();
    }
  if (isFlour(slug) || isBare()) return;
  const one = g.len * k;
  const loose = (px: number, py: number, n: number) => {
    const spin = rnd(n, 21) * Math.PI * 2;
    bit(c, slug, px, py, k * (0.88 + rnd(n, 22) * 0.24), spin, n);
  };
  const near = (n: number) => (rnd(n, 23) + rnd(n, 24) - 1) * one * 2.4;
  let n = 0;
  for (let i = 1; i < cols; i++)
    for (let v = y; v < y + h; v += one * 0.42, n++) loose(ox + i * size + near(n), v, n);
  for (let j = 1; j < rows; j++)
    for (let u = x; u < x + w; u += one * 0.42, n++) loose(u, oy + j * size + near(n), n);
}

/** Round heap seen from above, `r` from the middle to the edge. */
export function heap(c: Ctx, slug: PublicProductSlug, x: number, y: number, r: number) {
  stamp(c, `heap-${slug}${sheetTag()}`, { l: 104, r: 104, t: 104, b: 104 }, x, y, r / 98, (q) => {
    q.imageSmoothingQuality = 'high';
    if (cut(`heap-${slug}`)) real(q, `heap-${slug}`, 0, 0, 1);
    else {
      ell(q, 0, 0, 98);
      inked(q, KIND[slug].base, 2);
    }
  });
}

/**
 * Grain heaped in an open container seen from the side. (x, y) is the middle of the opening, `rx` and
 * `ry` its half width and half depth, `h` the peak above it. It rises from inside as `fill` grows.
 */
export function pile(
  c: Ctx,
  slug: PublicProductSlug,
  x: number,
  y: number,
  rx: number,
  ry: number,
  h: number,
  fill = 1,
  k = 0.72,
) {
  if (fill < 0.02) return;
  const id = `pile-${slug}-${[rx, ry, h].map((v) => Math.round(v)).join('x')}`;
  const grow = clamp(fill);
  c.save();
  c.beginPath();
  c.moveTo(x - rx, y);
  c.lineTo(x - rx, y - h - 26);
  c.lineTo(x + rx, y - h - 26);
  c.lineTo(x + rx, y);
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI);
  c.clip();
  stamp(
    c,
    `${id}${sheetTag()}`,
    { l: rx + 4, r: rx + 4, t: h + 14, b: ry + 4 },
    x,
    y + (1 - grow) * (h + ry),
    1,
    (q) => {
      const top = (u: number) => -h * (1 - Math.abs(u) ** 2.1) ** 0.9;
      const shape = () => {
        q.beginPath();
        q.moveTo(-rx, 0);
        for (let i = -20; i <= 20; i++) q.lineTo((i / 20) * rx, top(i / 20));
        q.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
        q.closePath();
      };
      shape();
      inside(q, () => bed(q, slug, -rx, -h - 2, rx * 2, h + ry + 4, k));
      if (isBare()) {
        shape();
        q.strokeStyle = M.ink;
        q.lineWidth = 1.6;
        q.stroke();
        return;
      }
      // Loose grains break up the outline.
      const g = KIND[slug];
      if (!isFlour(slug)) {
        const n = Math.round((rx * 2) / (g.len * k * 0.62));
        for (let i = 0; i <= n; i++) {
          const u = (i / n) * 1.96 - 0.98;
          bit(q, slug, u * rx, top(u) + rnd(i, 3) * 3, k * 0.98, (rnd(i, 4) - 0.5) * 1.5 + u, i);
        }
      }
      // Rounded by light from the upper left.
      q.globalCompositeOperation = 'source-atop';
      const s = q.createLinearGradient(-rx * 0.7, -h, rx * 0.8, ry * 1.2);
      s.addColorStop(0, 'rgba(255,250,235,0.2)');
      s.addColorStop(0.42, 'rgba(60,30,8,0)');
      s.addColorStop(1, 'rgba(48,24,6,0.5)');
      q.fillStyle = s;
      q.fillRect(-rx - 8, -h - 14, rx * 2 + 16, h + ry + 20);
    },
  );
  c.restore();
}

/** Upright block of grain, for tubes and pouch windows. Top-left at (x, y). */
export function column(
  c: Ctx,
  slug: PublicProductSlug,
  x: number,
  y: number,
  w: number,
  h: number,
  k: number,
) {
  stamp(
    c,
    `column-${slug}-${Math.round(w)}x${Math.round(h)}${sheetTag()}`,
    { l: 0, r: w, t: 0, b: h },
    x,
    y,
    1,
    (q) => {
      q.beginPath();
      q.rect(0, 0, w, h);
      inside(q, () => bed(q, slug, 0, 0, w, h, k));
    },
  );
}

/** Veil of fine flour round a falling stream. */
function dust(c: Ctx, slug: PublicProductSlug, x: number, y0: number, y1: number, w: number) {
  if (isBare()) return;
  const half = w * 0.9 + 3;
  faded(c, 0.85, () => {
    c.save();
    c.translate(x, y0);
    c.scale(half / 50, (y1 - y0) / 100);
    stamp(c, `dust-${slug}`, { l: 50, r: 50, t: 0, b: 100 }, 0, 0, 1, (q) => {
      const g = q.createLinearGradient(-50, 0, 50, 0);
      for (const [p, a] of [
        [0, 0],
        [0.3, 0.55],
        [0.5, 0.95],
        [0.7, 0.55],
        [1, 0],
      ] as const)
        g.addColorStop(p, `rgba(${KIND[slug].dust},${a})`);
      q.fillStyle = g;
      q.fillRect(-50, 0, 100, 100);
    });
    c.restore();
  });
}

/** Grain falling between two heights. Each grain drifts a set distance per frame, so it never strobes. */
export function stream(
  c: Ctx,
  slug: PublicProductSlug,
  x: number,
  y0: number,
  y1: number,
  width: number,
  f: number,
  o: {
    n?: number;
    speed?: number;
    scale?: number;
    seed?: number;
    spread?: number;
    endX?: number;
  } = {},
) {
  const L = y1 - y0;
  if (L <= 2) return;
  if (isFlour(slug)) dust(c, slug, x, y0, y1, width);
  const n = o.n ?? Math.round(L / 9);
  const speed = o.speed ?? 14;
  for (let i = 0; i < n; i++) {
    const s = i + (o.seed ?? 0) * 97;
    const t = mod(rnd(s, 5) * L + f * speed * (0.85 + rnd(s, 6) * 0.3), L) / L;
    const w = width * (1 + (o.spread ?? 0) * t);
    const mid = o.endX === undefined ? x : lerp(x, o.endX, smooth(t));
    bit(
      c,
      slug,
      mid + (rnd(s, 7) - 0.5) * w,
      y0 + t * L,
      (o.scale ?? 1) * (0.85 + rnd(s, 8) * 0.3),
      rnd(s, 9) * Math.PI + f * 0.05 * (i % 2 ? 1 : -1),
      i,
    );
  }
}

/** Steel katori from the side, standing on y = 0. `r` is half its width. */
export function katoriSide(
  c: Ctx,
  slug: PublicProductSlug,
  x: number,
  y: number,
  r: number,
  fill: number,
) {
  const k = r / 55;
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  real(c, 'katori-side', 0, 0);
  pile(c, slug, 0, -47.5, 50, 10.5, 17, fill, 0.72 / Math.max(0.8, k));
  c.restore();
}

/** Steel katori from above. */
export function katoriTop(
  c: Ctx,
  slug: PublicProductSlug,
  x: number,
  y: number,
  r: number,
  fill: number,
) {
  stamp(c, `katori-top${sheetTag()}`, { l: 114, r: 114, t: 114, b: 118 }, x, y, r / 100, (q) => {
    if (!isBare()) {
      const g = q.createRadialGradient(5, 9, 82, 5, 9, 113);
      g.addColorStop(0, 'rgba(40,24,10,0.6)');
      g.addColorStop(1, 'rgba(40,24,10,0)');
      q.fillStyle = g;
      ell(q, 5, 9, 113);
      q.fill();
    }
    q.imageSmoothingQuality = 'high';
    real(q, 'katori-top' satisfies PictureId, 0, 0, 100 / 55);
  });
  if (fill <= 0.01) return;
  const size = r * 0.86 * Math.sqrt(clamp(fill));
  heap(c, slug, x, y, size);
  if (isBare()) return;
  // The rim throws a little shade on the grain.
  faded(c, clamp(fill * 1.4 - 0.4), () =>
    stamp(c, 'katori-rim-shade', { l: 104, r: 104, t: 104, b: 104 }, x, y, r / 100, (q) => {
      const g = q.createRadialGradient(4, 6, 58, 0, 0, 91);
      g.addColorStop(0, 'rgba(40,22,8,0)');
      g.addColorStop(0.8, 'rgba(40,22,8,0.1)');
      g.addColorStop(1, 'rgba(40,22,8,0.5)');
      q.fillStyle = g;
      q.beginPath();
      q.arc(0, 0, 90, 0, TAU);
      q.fill();
    }),
  );
}
