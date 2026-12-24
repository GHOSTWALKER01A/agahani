/**
 * The illustrated edition's hand: Madhubani (Mithila) line, pattern and colour.
 * Outlines are two ink lines with ticks between them, areas are flat colour filled with pattern,
 * and there is no perspective. Everything can also be drawn "bare", as ink on uncoloured paper.
 */
import {
  type Ctx,
  type Pt,
  type Stage,
  K,
  TAU,
  at,
  clamp,
  ell,
  faded,
  group,
  line,
  mod,
  plate,
  poly,
  rnd,
  rr,
  sprite,
} from './lib';

export const M = {
  paper: '#F6E9C8',
  paperD: '#E3D0A0',
  ink: '#1B1F3A',
  neel: '#2C4A8C',
  neelD: '#1F2E5A',
  neelL: '#A9C3DC',
  haldi: '#E0A21B',
  haldiL: '#F3CC62',
  haldiP: '#FBE3A0',
  sindoor: '#C2321E',
  sindoorL: '#E88F72',
  dhaan: '#2F6B3A',
  dhaanL: '#7FA64F',
  dhaanP: '#C6D490',
  earth: '#C98B55',
  earthD: '#9A5F35',
  earthL: '#E6BC88',
  skin: '#B06D3F',
  skinD: '#96582F',
  white: '#FFFBF0',
} as const;

let bare = false;
/** While drawing bare, every colour becomes paper, so only the ink drawing is left. */
export const tint = (col: string) => (bare ? M.paper : col);
export const isBare = () => bare;
function drawnBare(draw: () => void) {
  const was = bare;
  bare = true;
  draw();
  bare = was;
}

/**
 * How a Mithila painter works: ink first, then colour. `ink` fades the drawing in on bare paper and
 * `bloom` spreads the colour outward from `from`.
 */
export function painted(
  s: Stage,
  o: { ink: number; bloom: number; from: Pt },
  draw: (inner: Stage) => void,
) {
  if (o.ink <= 0) return;
  if (o.bloom >= 1 && o.ink >= 1) {
    draw(s);
    return;
  }
  drawnBare(() => group(s, o.ink, draw));
  if (o.bloom <= 0) return;
  const reach = Math.hypot(s.W, s.H);
  const feather = reach * 0.34;
  const r = o.bloom * (reach + feather);
  group(s, o.ink, draw, (c) => {
    const g = c.createRadialGradient(
      o.from[0],
      o.from[1],
      Math.max(0, r - feather),
      o.from[0],
      o.from[1],
      Math.max(1, r),
    );
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, s.W, s.H);
  });
}

/** One thing in a scene on its way from ink drawing (0) to colour (1). */
export function bloomed(c: Ctx, t: number, draw: () => void) {
  if (t >= 1 || bare) {
    draw();
    return;
  }
  drawnBare(draw);
  faded(c, t, draw);
}

/* ---------- line and fill ---------- */

/** Fills and outlines the current path with one ink line. */
export function inked(c: Ctx, fill: string | null, lw = 2.4) {
  if (fill) {
    c.fillStyle = tint(fill);
    c.fill();
  }
  if (lw > 0) {
    c.strokeStyle = M.ink;
    c.lineWidth = lw;
    c.stroke();
  }
}

/** The signature Mithila contour: a double ink line with fine ticks between. */
export function contour(c: Ctx, fill: string | null, lw = 9, band: string = M.paper) {
  if (fill) {
    c.fillStyle = tint(fill);
    c.fill();
  }
  c.strokeStyle = M.ink;
  c.lineWidth = lw;
  c.stroke();
  c.strokeStyle = tint(band);
  c.lineWidth = lw * 0.56;
  c.stroke();
  c.save();
  c.lineCap = 'butt';
  c.setLineDash([lw * 0.15, lw * 0.52]);
  c.strokeStyle = M.ink;
  c.lineWidth = lw * 0.7;
  c.stroke();
  c.restore();
}

/** Runs `draw` clipped to the current path. */
export function inside(c: Ctx, draw: () => void) {
  c.save();
  c.clip();
  draw();
  c.restore();
}

/** Kachni: close parallel hand lines. */
export function hatch(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  step: number,
  col: string = M.ink,
  lw = 1.1,
  slope = 1,
) {
  c.beginPath();
  for (let i = -h; i < w; i += step) {
    c.moveTo(x + i, slope > 0 ? y + h : y);
    c.lineTo(x + i + h, slope > 0 ? y : y + h);
  }
  c.strokeStyle = col;
  c.lineWidth = lw;
  c.stroke();
}

export function dots(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  step: number,
  r: number,
  col: string,
) {
  c.beginPath();
  for (let j = 0, yy = y; yy <= y + h; yy += step, j++)
    for (let xx = x + (j % 2 ? step / 2 : 0); xx <= x + w; xx += step) {
      c.moveTo(xx + r, yy);
      c.arc(xx, yy, r, 0, TAU);
    }
  c.fillStyle = col;
  c.fill();
}

/** Places a cached drawing with its anchor at (x, y). `draw` works around the anchor. */
export function stamp(
  c: Ctx,
  id: string,
  box: { l: number; r: number; t: number; b: number },
  x: number,
  y: number,
  k: number,
  draw: (c: Ctx) => void,
  o: { flip?: boolean; rot?: number } = {},
) {
  const w = box.l + box.r;
  const h = box.t + box.b;
  const cv = sprite(`${id}${bare ? ':ink' : ''}`, w, h, (q) => {
    q.translate(box.l, box.t);
    draw(q);
  });
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  c.scale(o.flip ? -k : k, k);
  c.drawImage(cv, -box.l, -box.t, w, h);
  c.restore();
}

/**
 * Paints a still part of a scene once and reuses it. (x, y) is its top-left corner and `draw` works
 * in the same coordinates as the scene, before the shift by `dx`.
 */
export function still(
  c: Ctx,
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  draw: (c: Ctx) => void,
  dx = 0,
) {
  const cv = plate(`${id}${bare ? ':ink' : ''}`, w, h, bare ? 0.9 : 1.25, (q) => {
    q.translate(-x, -y);
    draw(q);
  });
  c.drawImage(cv, x - dx, y, w, h);
}

/* ---------- small motifs ---------- */

export function leaf(
  c: Ctx,
  x: number,
  y: number,
  len: number,
  w: number,
  rot: number,
  fill: string,
  lw = 1.6,
) {
  at(c, x, y, 1, rot, () => {
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(len * 0.45, -w, len, 0);
    c.quadraticCurveTo(len * 0.45, w, 0, 0);
    inked(c, fill, lw);
    line(c, len * 0.08, 0, len * 0.82, 0, M.ink, lw * 0.6);
  });
}

/** One loose grain. */
export function seed(c: Ctx, x: number, y: number, kind: 0 | 1) {
  stamp(c, `seed${kind}`, { l: 7, r: 7, t: 6, b: 6 }, x, y, 1, (q) => {
    ell(q, 0, 0, 4.6, 3.8);
    inked(q, kind ? M.haldiL : M.sindoorL, 1.2);
  });
}

export function flower(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  petals: string,
  heart: string,
  n = 8,
  lw = 1.6,
) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    c.beginPath();
    c.ellipse(
      x + Math.cos(a) * r * 0.6,
      y + Math.sin(a) * r * 0.6,
      r * 0.42,
      (r * 1.7) / n,
      a,
      0,
      TAU,
    );
    inked(c, petals, lw);
  }
  ell(c, x, y, r * 0.3);
  inked(c, heart, lw);
  ell(c, x, y, r * 0.09);
  c.fillStyle = M.ink;
  c.fill();
}

/** Loose flowers, buds and dots that fill the empty paper, as in a Kohbar painting. */
const FILLERS = 6;
function filler(c: Ctx, kind: number) {
  if (kind === 0) flower(c, 0, 0, 19, M.sindoorL, M.haldi);
  else if (kind === 1) {
    c.beginPath();
    c.moveTo(0, 24);
    c.quadraticCurveTo(-5, 4, 3, -14);
    c.strokeStyle = M.ink;
    c.lineWidth = 1.8;
    c.stroke();
    for (const [y, d] of [
      [16, 1],
      [10, -1],
      [2, 1],
      [-4, -1],
    ] as const)
      leaf(c, -1, y, 18, 6, d > 0 ? -0.6 : Math.PI + 0.6, M.dhaanL, 1.3);
    flower(c, 4, -20, 11, M.haldiL, M.sindoor, 6, 1.3);
  } else if (kind === 2) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      ell(c, Math.cos(a) * 9, Math.sin(a) * 9, 2.6);
      c.fillStyle = tint(M.sindoor);
      if (bare) c.fillStyle = M.ink;
      c.fill();
    }
    ell(c, 0, 0, 3.4);
    inked(c, M.haldi, 1.3);
  } else if (kind === 3) flower(c, 0, 0, 14, M.neelL, M.haldiL, 6);
  else if (kind === 4) {
    leaf(c, 0, 0, 22, 7, -0.5, M.dhaanL, 1.4);
    leaf(c, 0, 0, 22, 7, Math.PI + 0.5, M.dhaanL, 1.4);
    leaf(c, 0, 0, 22, 6, -Math.PI / 2, M.dhaan, 1.4);
  } else {
    c.beginPath();
    c.arc(0, 0, 10, 0.4, Math.PI * 1.7);
    c.strokeStyle = M.ink;
    c.lineWidth = 1.8;
    c.stroke();
    ell(c, 0, 0, 3.2);
    inked(c, M.sindoor, 1.2);
  }
}
export function scatter(
  c: Ctx,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  dx: number,
  seed: number,
  step = 92,
) {
  let row = 0;
  for (let y = y0 + step * 0.4; y < y1; y += step * 0.62, row++) {
    const first = Math.floor((x0 + dx) / step) - 1;
    for (let i = first; i * step - dx < x1 + step; i++) {
      const id = i * 31 + row * 7 + seed;
      const x = i * step - dx + (row % 2 ? step / 2 : 0) + (rnd(id, 3) - 0.5) * 22;
      const yy = y + (rnd(id, 4) - 0.5) * 20;
      if (yy < y0 || yy > y1) continue;
      const kind = Math.floor(rnd(id, 5) * FILLERS);
      stamp(
        c,
        `fill${kind}`,
        { l: 32, r: 32, t: 36, b: 32 },
        x,
        yy,
        0.8 + rnd(id, 6) * 0.35,
        (q) => filler(q, kind),
        {
          rot: kind === 1 ? 0 : rnd(id, 7) * 1.2 - 0.6,
        },
      );
    }
  }
}

/* ---------- grounds and borders ---------- */

/** Hand-made paper with straw flecks. */
export function paper(c: Ctx, W: number, H: number, dx: number) {
  c.fillStyle = M.paper;
  c.fillRect(0, 0, W, H);
  const T = 360;
  for (let x = -mod(dx, T); x < W; x += T)
    for (let y = 0; y < H; y += T)
      c.drawImage(
        sprite('paper', T, T, (q) => {
          for (let i = 0; i < 150; i++) {
            const a = rnd(i, 1) * TAU;
            const px = 8 + rnd(i, 2) * (T - 16);
            const py = 8 + rnd(i, 3) * (T - 16);
            const l = 2 + rnd(i, 4) * 6;
            line(q, px, py, px + Math.cos(a) * l, py + Math.sin(a) * l, 'rgba(150,112,52,0.2)', 1);
          }
        }),
        x,
        y,
        T,
        T,
      );
}

/** Flat colour area with a sparse texture, edges left to the caller. */
export function wash(c: Ctx, x: number, y: number, w: number, h: number, col: string) {
  if (bare) return;
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}

/** Border band between the stacked scenes: rules, temple triangles and lotus. */
export function frieze(c: Ctx, W: number, y: number, h: number, dx: number) {
  const T = 144;
  for (let x = -mod(dx, T) - T; x < W + T; x += T) {
    const cv = sprite(`frieze${Math.round(h)}${bare ? ':ink' : ''}`, T, h, (q) => {
      q.fillStyle = tint(M.neelD);
      q.fillRect(-2, 0, T + 4, h);
      const e = h * 0.15;
      q.fillStyle = tint(M.haldi);
      q.fillRect(-2, 0, T + 4, e);
      q.fillRect(-2, h - e, T + 4, e);
      for (let i = 0; i < 12; i++) {
        const tx = (i * T) / 12;
        poly(q, [
          [tx, h - e],
          [tx + T / 24, h - e - h * 0.17],
          [tx + T / 12, h - e],
        ]);
        q.fillStyle = tint(M.sindoor);
        q.fill();
      }
      for (const lx of [0, T / 2, T]) {
        const big = lx === T / 2;
        const cy = h * 0.47;
        for (let k = -2; k <= 2; k++) {
          const a = -Math.PI / 2 + k * 0.52;
          leaf(
            q,
            lx,
            cy + h * 0.16,
            h * (big ? 0.44 : 0.34),
            h * 0.1,
            a,
            big ? M.sindoorL : M.haldiL,
            1.2,
          );
        }
      }
      for (const lx of [T / 4, (T * 3) / 4]) {
        ell(q, lx, h * 0.46, h * 0.09);
        inked(q, M.white, 1.2);
      }
      for (const ly of [0.8, e, h - e, h - 0.8]) line(q, -2, ly, T + 2, ly, M.ink, 1.8);
    });
    c.drawImage(cv, x, y, T + 0.6, h);
  }
}

/** Large border field under the scene, where phone cards sit. */
export function underField(
  c: Ctx,
  W: number,
  y0: number,
  y1: number,
  dx: number,
  base: string,
  motif: string,
) {
  if (y1 <= y0) return;
  wash(c, 0, y0, W, y1 - y0, base);
  const T = 120;
  for (let j = 0, y = y0 + 58; y < y1 + 40; y += 82, j++)
    for (let x = -mod(dx + (j % 2) * 60, T) - 20; x < W + T; x += T)
      stamp(c, `under-${motif}`, { l: 50, r: 50, t: 42, b: 34 }, x, y, 1, (q) => {
        for (let k = -3; k <= 3; k++)
          leaf(
            q,
            0,
            18,
            k ? 40 - Math.abs(k) * 3 : 46,
            9,
            -Math.PI / 2 + k * 0.42,
            k % 2 ? motif : M.haldiL,
            1.4,
          );
        q.beginPath();
        q.moveTo(-34, 24);
        q.quadraticCurveTo(0, 38, 34, 24);
        q.strokeStyle = M.ink;
        q.lineWidth = 1.8;
        q.stroke();
      });
}

/** Quiet lattice for walls and cloth that carry page text. */
export function trellis(
  c: Ctx,
  W: number,
  y0: number,
  y1: number,
  base: string,
  thread: string,
  step = 104,
) {
  c.save();
  c.beginPath();
  c.rect(0, y0, W, y1 - y0);
  c.clip();
  c.fillStyle = tint(base);
  c.fillRect(0, y0, W, y1 - y0);
  c.globalAlpha *= 0.24;
  const h = y1 - y0;
  for (let x = -Math.ceil(h / step) * step; x < W + h; x += step) {
    line(c, x, y1, x + h, y0, thread, 1.6);
    line(c, x, y1, x - h, y0, thread, 1.6);
  }
  for (let j = 0, y = y1; y > y0 - step; y -= step / 2, j++)
    for (let x = (j % 2) * (step / 2); x < W + step; x += step) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        c.beginPath();
        c.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 6, 3, a, 0, TAU);
        c.fillStyle = thread;
        c.fill();
      }
      ell(c, x, y, 3);
      c.fill();
    }
  c.restore();
}

const HALO = {
  haldi: [M.haldiL, M.white, M.haldiP],
  sindoor: [M.sindoor, M.sindoorL, '#F6D3C4'],
  dhaan: [M.dhaan, M.dhaanL, M.dhaanP],
} as const;
/** Ring of petals behind the thing being talked about. */
export function halo(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  t: number,
  tone: keyof typeof HALO = 'haldi',
  narrow = 1,
) {
  if (t <= 0.01 || bare) return;
  const [a, b, heart] = HALO[tone];
  faded(c, t, () => {
    c.save();
    c.translate(x, y);
    c.scale(narrow, 1);
    stamp(
      c,
      `halo-${tone}`,
      { l: 206, r: 206, t: 206, b: 206 },
      0,
      0,
      (r / 200) * (0.92 + 0.08 * t),
      (q) => {
        for (let i = 0; i < 36; i++) {
          const v = (i / 36) * TAU;
          leaf(q, Math.cos(v) * 136, Math.sin(v) * 136, i % 2 ? 64 : 50, 12, v, i % 2 ? a : b, 1.7);
        }
        ell(q, 0, 0, 142);
        contour(q, heart, 9, a);
      },
    );
    c.restore();
  });
}

/* ---------- sun, trees, crops ---------- */

/** Surya with a face, the same sign the packs carry. */
export function surya(c: Ctx, x: number, y: number, r: number, spin: number) {
  at(c, x, y, r / 60, spin, () => {
    stamp(c, 'surya-rays', { l: 112, r: 112, t: 112, b: 112 }, 0, 0, 1, (q) => {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        leaf(
          q,
          Math.cos(a) * 58,
          Math.sin(a) * 58,
          i % 2 ? 34 : 48,
          10,
          a,
          i % 2 ? M.haldiL : M.sindoor,
          1.8,
        );
      }
    });
  });
  stamp(c, 'surya-face', { l: 68, r: 68, t: 68, b: 68 }, x, y, r / 60, (q) => {
    ell(q, 0, 0, 58);
    contour(q, M.haldi, 9, M.haldiP);
    for (const d of [-1, 1]) {
      q.beginPath();
      q.moveTo(d * 5, -6);
      q.quadraticCurveTo(d * 22, -24, d * 41, -8);
      q.quadraticCurveTo(d * 22, 6, d * 5, -6);
      inked(q, M.white, 2);
      ell(q, d * 22, -8, 6);
      q.fillStyle = M.ink;
      q.fill();
      q.beginPath();
      q.moveTo(d * 5, -18);
      q.quadraticCurveTo(d * 22, -34, d * 42, -20);
      q.strokeStyle = M.ink;
      q.lineWidth = 2.8;
      q.stroke();
      ell(q, d * 30, 14, 7);
      q.fillStyle = tint(M.sindoorL);
      q.fill();
    }
    q.beginPath();
    q.moveTo(0, -8);
    q.lineTo(-5, 14);
    q.lineTo(5, 14);
    q.strokeStyle = M.ink;
    q.lineWidth = 2;
    q.stroke();
    q.beginPath();
    q.moveTo(-15, 25);
    q.quadraticCurveTo(0, 36, 15, 25);
    q.quadraticCurveTo(0, 27, -15, 25);
    inked(q, M.sindoor, 1.8);
    leaf(q, 0, -24, 18, 5, -Math.PI / 2, M.sindoor, 1.6);
  });
}

/** Ordered Mithila tree: patterned trunk, a closed crown, leaves in rings. */
export function treeMotif(c: Ctx, x: number, y: number, k: number, kind: 0 | 1 | 2) {
  stamp(c, `tree${kind}`, { l: 150, r: 150, t: 370, b: 8 }, x, y, k, (q) => {
    const crown = [M.dhaanP, '#B9CF85', M.haldiP][kind] as string;
    const a = [M.dhaan, M.dhaanL, M.dhaanL][kind] as string;
    const b = [M.dhaanL, M.dhaan, M.sindoorL][kind] as string;
    q.beginPath();
    q.moveTo(-17, 0);
    q.quadraticCurveTo(-7, -60, -11, -150);
    q.lineTo(11, -150);
    q.quadraticCurveTo(7, -60, 17, 0);
    q.closePath();
    contour(q, M.earth, 7);
    for (let i = 0; i < 6; i++) line(q, -7, -18 - i * 20, 7, -26 - i * 20, M.ink, 1.6);
    const cy = -228;
    q.beginPath();
    if (kind === 1) {
      q.moveTo(0, -362);
      q.bezierCurveTo(120, -300, 150, -170, 0, -128);
      q.bezierCurveTo(-150, -170, -120, -300, 0, -362);
    } else q.ellipse(0, cy, kind === 2 ? 128 : 138, kind === 2 ? 116 : 104, 0, 0, TAU);
    contour(q, crown, 8);
    inside(q, () => {
      line(q, 0, -130, 0, -330, M.ink, 4);
      for (let i = 0; i < 5; i++)
        for (const d of [-1, 1]) {
          q.beginPath();
          q.moveTo(0, -140 - i * 36);
          q.quadraticCurveTo(d * 56, -156 - i * 36, d * (104 - i * 14), -186 - i * 34);
          q.strokeStyle = M.ink;
          q.lineWidth = 2.6;
          q.stroke();
          for (let j = 1; j <= 5; j++) {
            const t = j / 5.4;
            const bx = d * (104 - i * 14) * t * (1.08 - 0.08 * t);
            const by = -140 - i * 36 - (46 + i * -2) * t * t - 8 * t;
            leaf(q, bx, by, 27, 8, d > 0 ? -1.15 : Math.PI + 1.15, j % 2 ? a : b, 1.5);
            leaf(q, bx, by, 25, 8, d > 0 ? 0.62 : Math.PI - 0.62, j % 2 ? b : a, 1.5);
          }
        }
      for (let i = 0; i < 7; i++)
        flower(
          q,
          (rnd(i, 61 + kind) - 0.5) * 190,
          cy + (rnd(i, 62 + kind) - 0.5) * 150,
          12,
          kind === 2 ? M.haldi : M.sindoor,
          M.haldiL,
          6,
          1.3,
        );
    });
  });
}

/** One paddy clump: arching stalks with counted grains. `ripe` picks gold or green. */
export function paddyClump(c: Ctx, x: number, y: number, k: number, kind: number, sway: number) {
  stamp(
    c,
    `paddy${kind}`,
    { l: 95, r: 95, t: 205, b: 6 },
    x,
    y,
    k,
    (q) => {
      const stalks = kind ? [-2, -1, 0.4, 1.5, 2.4] : [-2.4, -1.4, -0.4, 1, 2];
      for (const v of [-2.6, -1.2, 1.3, 2.7]) {
        q.beginPath();
        q.moveTo(v * 3 - 3, 0);
        q.quadraticCurveTo(v * 9, -70, v * 27, -112 + Math.abs(v) * 12);
        q.quadraticCurveTo(v * 13, -62, v * 3 + 4, 0);
        q.closePath();
        inked(q, v > 0 ? M.dhaanL : M.dhaan, 1.7);
      }
      stalks.forEach((v, i) => {
        const top = -166 - (i % 2) * 16;
        const d = v < 0 ? -1 : 1;
        const tx = v * 17;
        q.beginPath();
        q.moveTo(v * 3, 0);
        q.quadraticCurveTo(v * 6, top * 0.6, tx, top);
        q.quadraticCurveTo(tx + d * 14, top - 10, tx + d * 33, top + 34);
        q.strokeStyle = M.ink;
        q.lineWidth = 4.4;
        q.stroke();
        q.strokeStyle = tint(M.dhaanL);
        q.lineWidth = 2;
        q.stroke();
        for (let g = 0; g < 9; g++) {
          const t = g / 8;
          const gx = tx + d * (6 + 28 * t);
          const gy = top + 40 * t * t - 6 * (1 - t);
          for (const e of [-1, 1]) {
            q.beginPath();
            q.ellipse(gx + e * 4.4, gy + 5, 3.7, 6.6, e * 0.5 + d * -0.2, 0, TAU);
            inked(q, g % 2 ? M.haldi : M.haldiL, 1.3);
          }
        }
      });
    },
    { rot: sway },
  );
}

export function sheafMotif(c: Ctx, x: number, y: number, k: number) {
  stamp(c, 'sheaf', { l: 105, r: 105, t: 268, b: 8 }, x, y, k, (q) => {
    for (let i = -6; i <= 6; i++) {
      const tx = i * 13;
      for (let g = 0; g < 7; g++)
        for (const e of [-1, 1]) {
          q.beginPath();
          q.ellipse(
            tx * (1 + g * 0.02) + e * 4 + i * g * 0.35,
            -206 - 10 * (6 - Math.abs(i)) * 0.62 + g * 9 - 12,
            3.6,
            6.4,
            e * 0.5 + i * 0.06,
            0,
            TAU,
          );
          inked(q, (g + i) % 2 ? M.haldi : M.haldiL, 1.2);
        }
    }
    q.beginPath();
    q.moveTo(-86, -182);
    q.quadraticCurveTo(-26, -128, -30, -104);
    q.quadraticCurveTo(-26, -60, -62, 0);
    q.lineTo(62, 0);
    q.quadraticCurveTo(26, -60, 30, -104);
    q.quadraticCurveTo(26, -128, 86, -182);
    q.quadraticCurveTo(0, -214, -86, -182);
    q.closePath();
    contour(q, M.haldiL, 7);
    inside(q, () => {
      q.beginPath();
      for (let i = -9; i <= 9; i++) {
        q.moveTo(i * 9.5, -196);
        q.quadraticCurveTo(i * 3.1, -118, i * 6.8, 0);
      }
      q.strokeStyle = M.ink;
      q.lineWidth = 1.5;
      q.stroke();
    });
    rr(q, -35, -120, 70, 26, 9);
    contour(q, M.sindoor, 5);
    dots(q, -24, -107, 48, 2, 12, 2.4, tint(M.haldiL));
  });
}

/** Arhar: tall stems with paired leaves, yellow flowers and pods. */
export function arharMotif(c: Ctx, x: number, y: number, k: number, sway: number) {
  stamp(
    c,
    'arhar',
    { l: 80, r: 80, t: 268, b: 6 },
    x,
    y,
    k,
    (q) => {
      for (const v of [-1, 0, 1]) {
        q.beginPath();
        q.moveTo(v * 8, 0);
        q.quadraticCurveTo(v * 16, -120, v * 38, -236 + Math.abs(v) * 28);
        q.strokeStyle = M.ink;
        q.lineWidth = 3.4;
        q.stroke();
        for (let i = 0; i < 7; i++) {
          const t = 0.2 + i * 0.12;
          const px = v * (8 + 30 * t * t + 6 * t);
          const py = (-236 + Math.abs(v) * 28) * t;
          leaf(q, px, py, 30, 8, -0.5, i % 2 ? M.dhaan : M.dhaanL, 1.4);
          leaf(q, px, py, 30, 8, Math.PI + 0.5, i % 2 ? M.dhaanL : M.dhaan, 1.4);
          if (i > 2 && i % 2) leaf(q, px, py + 5, 24, 5, 1.1 + v * 0.3, M.sindoorL, 1.2);
        }
        flower(q, v * 38, -240 + Math.abs(v) * 28, 12, M.haldi, M.sindoor, 5, 1.3);
      }
    },
    { rot: sway },
  );
}

/* ---------- water ---------- */

export function water(c: Ctx, W: number, y0: number, y1: number, dx: number, drift: number) {
  wash(c, 0, y0, W, y1 - y0, M.neelL);
  const T = 132;
  const R = 34;
  c.save();
  c.beginPath();
  c.rect(0, y0, W, y1 - y0);
  c.clip();
  for (let j = 0, y = y0; y < y1; y += R, j++)
    for (let x = -mod(dx + (j % 2) * (T / 2) + drift * (j % 2 ? 1 : -1), T) - T; x < W + T; x += T)
      c.drawImage(
        sprite(`wave${bare ? ':ink' : ''}`, T, R, (q) => {
          for (const [r, lw] of [
            [60, 1.7],
            [46, 1.2],
            [32, 1],
          ] as const) {
            q.beginPath();
            q.ellipse(T / 2, R + 4, r, r * 0.52, 0, Math.PI, TAU);
            q.strokeStyle = bare ? 'rgba(27,31,58,0.55)' : 'rgba(44,74,140,0.72)';
            q.lineWidth = lw;
            q.stroke();
          }
        }),
        x,
        y,
        T,
        R,
      );
  c.restore();
}

export function lilyLeaf(c: Ctx, x: number, y: number, k: number, kind: 0 | 1) {
  stamp(c, `lily${kind}`, { l: 76, r: 76, t: 56, b: 56 }, x, y, k, (q) => {
    q.beginPath();
    q.ellipse(0, 0, 66, 47, 0, 0.16, TAU - 0.16);
    q.lineTo(10, 0);
    q.closePath();
    contour(q, kind ? M.dhaanL : M.dhaan, 7);
    for (let i = 1; i < 16; i++) {
      const a = 0.16 + (i / 16) * (TAU - 0.32);
      line(
        q,
        Math.cos(a) * 12,
        Math.sin(a) * 9,
        Math.cos(a) * 54,
        Math.sin(a) * 38,
        bare ? M.ink : kind ? M.dhaan : M.dhaanP,
        1.6,
      );
    }
    ell(q, 0, 0, 7, 5);
    inked(q, M.haldiL, 1.4);
  });
}

export function lotus(c: Ctx, x: number, y: number, k: number) {
  stamp(c, 'lotus', { l: 48, r: 48, t: 62, b: 14 }, x, y, k, (q) => {
    for (const v of [-3, 3, -2, 2, -1, 1, 0])
      leaf(
        q,
        0,
        0,
        50 - Math.abs(v) * 3,
        11,
        -Math.PI / 2 + v * 0.42,
        v % 2 ? M.sindoorL : M.white,
        1.7,
      );
    q.beginPath();
    q.moveTo(-22, -2);
    q.quadraticCurveTo(0, 14, 22, -2);
    inked(q, M.dhaanL, 1.7);
  });
}

export function fishMotif(
  c: Ctx,
  x: number,
  y: number,
  k: number,
  flip: boolean,
  kind: 0 | 1,
  wag: number,
) {
  at(c, x, y, 1, 0, () => {
    const d = flip ? -1 : 1;
    c.save();
    c.scale(d * k, k);
    stamp(
      c,
      `fishtail${kind}`,
      { l: 42, r: 10, t: 34, b: 34 },
      -52,
      0,
      1,
      (q) => {
        poly(q, [
          [4, 0],
          [-34, -27],
          [-24, 0],
          [-34, 27],
        ]);
        inked(q, kind ? M.haldi : M.sindoor, 3);
        for (const v of [-14, -7, 0, 7, 14]) line(q, -4, v * 0.3, -26, v, M.ink, 1.1);
      },
      { rot: wag },
    );
    stamp(c, `fish${kind}`, { l: 66, r: 78, t: 44, b: 44 }, 0, 0, 1, (q) => {
      poly(q, [
        [-10, -24],
        [8, -40],
        [26, -24],
      ]);
      inked(q, kind ? M.haldi : M.sindoor, 2);
      q.beginPath();
      q.moveTo(-58, 0);
      q.quadraticCurveTo(4, -52, 68, 0);
      q.quadraticCurveTo(4, 52, -58, 0);
      q.closePath();
      contour(q, kind ? M.sindoorL : M.haldiL, 7);
      inside(q, () => {
        for (let cx = -46; cx < 28; cx += 13)
          for (let cy = -28; cy <= 28; cy += 12) {
            q.beginPath();
            q.arc(cx + (Math.round((cy + 28) / 12) % 2) * 6.5, cy, 7.5, -Math.PI / 2, Math.PI / 2);
            q.strokeStyle = M.ink;
            q.lineWidth = 1.2;
            q.stroke();
          }
        q.beginPath();
        q.moveTo(34, -34);
        q.quadraticCurveTo(22, 0, 34, 34);
        q.lineTo(90, 34);
        q.lineTo(90, -34);
        q.closePath();
        inked(q, kind ? M.haldiL : M.sindoorL, 2);
      });
      ell(q, 45, -5, 7.4);
      inked(q, M.white, 1.8);
      ell(q, 46, -5, 3);
      q.fillStyle = M.ink;
      q.fill();
    });
    c.restore();
  });
}

/* ---------- birds ---------- */

export function parrot(c: Ctx, x: number, y: number, k: number, flip: boolean) {
  stamp(
    c,
    'parrot',
    { l: 74, r: 44, t: 46, b: 40 },
    x,
    y,
    k,
    (q) => {
      for (const v of [0, 1, 2])
        leaf(
          q,
          -20,
          6 + v * 3,
          50 - v * 7,
          6,
          Math.PI - 0.24 - v * 0.09,
          v % 2 ? M.haldiL : M.dhaan,
          1.5,
        );
      q.beginPath();
      q.moveTo(-26, 8);
      q.quadraticCurveTo(-14, -26, 12, -30);
      q.quadraticCurveTo(30, -30, 30, -14);
      q.quadraticCurveTo(26, 22, -4, 22);
      q.quadraticCurveTo(-18, 20, -26, 8);
      q.closePath();
      contour(q, M.dhaanL, 5);
      q.beginPath();
      q.moveTo(28, -22);
      q.quadraticCurveTo(44, -18, 34, -4);
      q.lineTo(28, -11);
      q.closePath();
      inked(q, M.sindoor, 1.6);
      ell(q, 18, -17, 5.4);
      inked(q, M.white, 1.5);
      ell(q, 19, -17, 2.2);
      q.fillStyle = M.ink;
      q.fill();
      leaf(q, 6, -4, 34, 10, Math.PI - 0.55, M.dhaan, 1.6);
      line(q, 2, 22, 2, 34, M.ink, 2);
      line(q, 10, 20, 10, 34, M.ink, 2);
    },
    { flip },
  );
}

export function peacock(c: Ctx, x: number, y: number, k: number, flip: boolean) {
  stamp(
    c,
    'peacock',
    { l: 190, r: 92, t: 214, b: 8 },
    x,
    y,
    k,
    (q) => {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + 0.16 + i * 0.13;
        const l = 164 - Math.abs(i - 4) * 5;
        leaf(q, 0, -66, l, 17, a, i % 2 ? M.dhaan : M.dhaanL, 1.7);
        const ex = Math.cos(a) * l * 0.8;
        const ey = -66 + Math.sin(a) * l * 0.8;
        ell(q, ex, ey, 11, 8, a);
        inked(q, M.haldi, 1.5);
        ell(q, ex, ey, 5.5, 4, a);
        inked(q, M.neel, 1.2);
      }
      for (const dx of [-6, 10]) line(q, dx, -30, dx + 3, 0, M.ink, 3);
      q.beginPath();
      q.moveTo(-34, -66);
      q.quadraticCurveTo(-10, -112, 26, -108);
      q.quadraticCurveTo(38, -140, 34, -164);
      q.quadraticCurveTo(38, -186, 56, -184);
      q.quadraticCurveTo(72, -180, 66, -158);
      q.quadraticCurveTo(62, -120, 58, -84);
      q.quadraticCurveTo(44, -28, 4, -28);
      q.quadraticCurveTo(-26, -34, -34, -66);
      q.closePath();
      contour(q, M.neel, 7, M.neelL);
      leaf(q, 66, -170, 24, 5, 0.2, M.haldi, 1.6);
      ell(q, 54, -170, 6.4, 5);
      inked(q, M.white, 1.5);
      ell(q, 56, -170, 2.4);
      q.fillStyle = M.ink;
      q.fill();
      for (const v of [-1, 0, 1]) {
        line(q, 50, -186, 50 + v * 10, -204, M.ink, 1.6);
        ell(q, 50 + v * 10, -206, 3.6);
        inked(q, M.haldi, 1.2);
      }
      leaf(q, 34, -76, 56, 17, Math.PI - 0.2, M.haldiL, 1.8);
      leaf(q, 32, -70, 42, 11, Math.PI - 0.12, M.sindoorL, 1.5);
    },
    { flip },
  );
}

/* ---------- buildings ---------- */

/** Mud house with a painted wall: lotus pond, fish and a decorated door. */
export function hutMotif(c: Ctx, x: number, y: number, k: number, kind: 0 | 1) {
  stamp(c, `hut${kind}`, { l: 228, r: 228, t: 290, b: 8 }, x, y, k, (q) => {
    q.beginPath();
    q.rect(-180, -166, 360, 166);
    contour(q, kind ? M.earthL : M.white, 8);
    q.fillStyle = tint(M.sindoor);
    q.fillRect(-176, -22, 352, 20);
    for (let i = 0; i < 24; i++) {
      poly(q, [
        [-176 + i * 14.6, -22],
        [-168.7 + i * 14.6, -34],
        [-161.4 + i * 14.6, -22],
      ]);
      inked(q, M.haldi, 1);
    }
    q.beginPath();
    q.rect(-32, -128, 64, 126);
    contour(q, M.neel, 7, M.haldiL);
    line(q, 0, -126, 0, -4, M.ink, 2.4);
    for (const d of [-1, 1])
      for (const v of [-100, -62, -26]) flower(q, d * 15, v, 9, M.haldiL, M.sindoor, 6, 1.2);
    for (const d of [-1, 1]) {
      flower(q, d * 104, -98, 32, d > 0 ? M.sindoorL : M.neelL, M.haldi, 10, 1.7);
      for (const v of [-1, 1])
        leaf(q, d * 104 + v * 26, -66, 34, 9, v > 0 ? 0.35 : Math.PI - 0.35, M.dhaanL, 1.5);
      q.save();
      q.translate(d * 104, -46);
      q.scale(d * 0.44, 0.44);
      q.beginPath();
      q.moveTo(-58, 0);
      q.quadraticCurveTo(4, -46, 68, 0);
      q.quadraticCurveTo(4, 46, -58, 0);
      inked(q, M.haldiL, 3.4);
      ell(q, 44, -5, 7);
      inked(q, M.white, 2.6);
      q.restore();
    }
    q.beginPath();
    q.moveTo(-216, -152);
    q.quadraticCurveTo(-150, -250, -120, -272);
    q.lineTo(120, -272);
    q.quadraticCurveTo(150, -250, 216, -152);
    q.closePath();
    contour(q, kind ? M.haldi : M.haldiL, 8);
    inside(q, () => {
      for (let r = 0; r < 6; r++) {
        q.beginPath();
        for (let i = -20; i < 21; i++) {
          q.moveTo(i * 13 + (r % 2) * 6.5, -272 + r * 21);
          q.lineTo(i * 13 + (r % 2) * 6.5 + i * 0.9, -252 + r * 21);
        }
        q.strokeStyle = M.ink;
        q.lineWidth = 1.5;
        q.stroke();
        line(q, -220, -251 + r * 21, 220, -251 + r * 21, M.ink, 1.1);
      }
    });
    for (let i = 0; i < 9; i++) ell(q, -96 + i * 24, -276, 6);
    inked(q, M.sindoor, 1.6);
  });
}

export const visible = (x: number, half: number, W: number) => x > -half && x < W + half;
export const swing = (f: number, i: number, amount = 0.02) => Math.sin(f * 0.11 + i * 1.7) * amount;
export { clamp, K };
