/**
 * Chapter 3, frames 288-419: grain in through the hopper and sieves, five machines that take their
 * colour one by one, seven katoris on linen, and the spoon.
 */
import type { PublicProductSlug } from '@agahani/shared';
import {
  type Ctx,
  type Stage,
  TAU,
  at,
  ease,
  ell,
  glide,
  group,
  lerp,
  line,
  mod,
  poly,
  rnd,
  seg,
} from './lib';
import {
  M,
  bloomed,
  contour,
  fishMotif,
  frieze,
  inked,
  inside,
  isBare,
  painted,
  paper,
  still,
  surya,
  tint,
  trellis,
  wash,
} from './mithila';
import { figure } from './figures';
import { bit, katoriSide, katoriTop, pile, stream } from './grains';
import { flame, lit, real, shade } from './real';
import { INSPECTOR, MILLER, foot, sackMotif, soopOfChana, through } from './scenery';
import { millFromAbove } from './map';
import { labScene, spoonPass } from './bench';

/** Order on the linen. Makhana sits in the middle, where the spoon comes down. */
export const KATORI_ORDER: PublicProductSlug[] = [
  'everyday-rice',
  'katarni-rice',
  'chana-dal',
  'makhana',
  'tur-dal',
  'besan',
  'sattu',
];

/** Katori centres and radius for the overhead hold, in frame units. */
export function katoriSpots(P: boolean): { x: number; y: number; r: number }[] {
  if (P) {
    // Kept inside the middle 80%, because tall phones trim the sides of a 9:16 frame.
    return [
      { x: 250, y: 266, r: 78 },
      { x: 470, y: 266, r: 78 },
      { x: 164, y: 466, r: 78 },
      { x: 360, y: 466, r: 78 },
      { x: 556, y: 466, r: 78 },
      { x: 250, y: 666, r: 78 },
      { x: 470, y: 666, r: 78 },
    ];
  }
  return KATORI_ORDER.map((_, i) => ({
    x: 172 + i * 209.3,
    y: 738 - 52 * Math.sin((Math.PI * i) / 6),
    r: 84,
  }));
}

/** Top of the border under a scene. */
const floorOf = (P: boolean) => (P ? 812 : 846);

/** How far the view travels along the line of machines. */
const dolly = (P: boolean) => (P ? 540 : 580);

/**
 * Mill wall: brick courses, a painted dado and the skylight with the sun behind it. The machines are
 * real, so the wall behind them stays plain; the painting is in the borders and the people.
 */
function wall(s: Stage, dx = 0) {
  const { c, W, P } = s;
  const floor = floorOf(P);
  const top = P ? 86 : 70;
  const wide = W + dolly(P);
  const sx = P ? 536 : 1190;
  still(
    c,
    `hall${W}`,
    0,
    0,
    wide,
    floor,
    (q) => {
      paper(q, wide, floor, 0);
      wash(q, 0, 0, wide, floor, '#F6E3B4');
      q.save();
      q.globalAlpha = 0.26;
      for (let j = 0, y = top + 40; y < floor - 96; y += 38, j++) {
        line(q, 0, y, wide, y, M.earthD, 1.3);
        for (let x = (j % 2) * 44 - 20; x < wide; x += 88)
          line(q, x + rnd(j * 31 + x, 3) * 8, y, x + 3, y + 38, M.earthD, 1.3);
      }
      q.restore();
      // Sunbeams from the skylight.
      for (let k = -4; k <= 4; k++) {
        const a = Math.PI / 2 + k * 0.2;
        const far = floor * 1.5;
        poly(q, [
          [sx, top + 34],
          [sx + Math.cos(a - 0.05) * far, top + Math.sin(a - 0.05) * far],
          [sx + Math.cos(a + 0.05) * far, top + Math.sin(a + 0.05) * far],
        ]);
        q.fillStyle = isBare() ? 'rgba(0,0,0,0)' : 'rgba(255,251,240,0.36)';
        q.fill();
      }
      wash(q, 0, floor - 84, wide, 84, M.earthL);
      line(q, 0, floor - 84, wide, floor - 84, M.ink, 3);
      line(q, 0, floor - 78, wide, floor - 78, M.ink, 1.3);
      for (let x = 0; x < wide; x += 26) {
        poly(q, [
          [x, floor - 78],
          [x + 13, floor - 56],
          [x + 26, floor - 78],
        ]);
        inked(q, (x / 26) % 2 ? M.sindoorL : M.haldi, 1.3);
      }
      // Round window hanging from the ceiling band.
      const r = P ? 62 : 84;
      q.beginPath();
      q.arc(sx, top + 34, r, 0, Math.PI);
      q.closePath();
      contour(q, M.neelL, 9, M.haldiL);
      inside(q, () => surya(q, sx, top + 40, r * 0.52, 0.1));
    },
    dx,
  );
  // The ceiling band is part of the picture's own frame, so it stays put while the wall goes by.
  still(c, `hall-top${W}`, 0, 0, W, top + 40, (q) => {
    paper(q, W, top + 4, 0);
    frieze(q, W, top, 34, 0);
  });
}

/* ---------- intake: platform, hopper and sieves ---------- */

const HOPPER_Y = -346;
/** Grain hopping along a sieve deck that is centred on y. */
function onDeck(c: Ctx, f: number, y: number, n: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const u = rnd(i, seed);
    const deep = rnd(i, seed + 2);
    const hop = Math.abs(Math.sin(f * 0.5 + i * 1.7)) * 8;
    bit(
      c,
      'chana-dal',
      -176 + mod(u * 352 + f * (4 + rnd(i, seed + 1) * 3), 352),
      y - 21 + deep * 22 - hop,
      1.12,
      i + f * 0.06,
      i,
    );
  }
}

/** Sack, hopper and the two sieves. The floor is y = 0 and the hopper stands on x = 0. */
function intakeRig(s: Stage, x: number, y: number, k: number) {
  const { c, f } = s;
  const pour = ease(f, 291, 296);
  const drop = ease(f, 296, 303);
  const run = ease(f, 302, 308);
  at(c, x, y, k, 0, () => {
    shade(c, -246, -4, 150);
    shade(c, 20, -4, 290);
    real(c, 'stage', -246, 0);
    real(c, 'rig', 0, 0);
    figure(c, -246, -418, 236, MILLER, { near: [38, -65], far: [42, -72], lean: 0.12 }, () =>
      sackMotif(c, 45, -62, 0.42, 0, 1.15 + pour * 0.62),
    );
    // Grain from the sack into the hopper, then down on to the first sieve.
    if (pour > 0)
      stream(c, 'chana-dal', -62, -566, lerp(-566, -520, pour), 40, f, {
        n: 30,
        scale: 1.1,
        spread: 1.1,
      });
    if (drop > 0)
      stream(c, 'chana-dal', 0, -344, lerp(-344, -258, drop), 40, f, {
        n: 40,
        scale: 1.1,
        spread: 1.6,
        seed: 2,
      });
    real(c, 'hopper', 0, HOPPER_Y);
    pile(c, 'chana-dal', 0, HOPPER_Y - 168, 130, 12, 38, pour);
    const shake = Math.sin(f * 0.9) * 1.6;
    for (const n of [0, 1] as const) {
      const sy = n ? -140 : -256;
      if (run > 0)
        stream(c, 'chana-dal', 0, sy + 6, sy + (n ? 96 : 104), 300, f, {
          n: Math.round((n ? 46 : 54) * run),
          scale: 1,
          seed: 5 + n,
        });
      real(c, 'tray', n ? -shake : shake, sy);
      if (run > 0) onDeck(c, f, sy, Math.round((n ? 60 : 90) * run), 11 + n * 5);
    }
    if (run > 0) {
      // Stones and stalks leave over the end of the top sieve.
      for (let i = 0; i < 9; i++) {
        const t = mod(rnd(i, 14) + f * 0.035, 1);
        const sx = 204 + t * 84;
        const sy = -268 + t * t * 226;
        if (i % 3) straw(c, sx, sy, i);
        else pebble(c, sx, sy, i);
      }
    }
    // Clean grain collects below; stones go to the tub.
    real(c, 'bin', 0, 0);
    pile(c, 'chana-dal', 0, -65, 160, 11, 30, ease(f, 303, 322));
    real(c, 'katori-side', 300, 0, 0.86);
    if (f >= 296 && f <= 320) s.mark?.('sieve', 0, -256, 'subject');
  });
}

function straw(c: Ctx, x: number, y: number, i: number) {
  if (isBare()) return;
  c.save();
  c.translate(x, y);
  c.rotate(-0.4 + i * 0.7);
  const g = c.createLinearGradient(0, -2, 0, 2);
  g.addColorStop(0, '#E2C684');
  g.addColorStop(1, '#8C6A34');
  c.fillStyle = g;
  c.fillRect(0, -1.8, 24, 3.6);
  c.restore();
}
function pebble(c: Ctx, x: number, y: number, i: number) {
  if (isBare()) return;
  const g = c.createRadialGradient(x - 3, y - 3, 1, x, y, 9);
  g.addColorStop(0, '#C9C4BC');
  g.addColorStop(1, '#6B655E');
  ell(c, x, y, 8.5, 6.5, i);
  c.fillStyle = g;
  c.fill();
}

function intake(s: Stage) {
  const { c, W, H, P, f } = s;
  const floor = floorOf(P);
  // A slow lean towards the sieves: about five pixels a frame at the edges.
  const push = ease(f, 299, 321);
  const look = P ? { x: 366, y: 600 } : { x: 920, y: 600 };
  const z = 1 + 0.09 * push;
  through(
    s,
    { x: W / 2 + (look.x - W / 2) * (1 - 1 / z), y: H / 2 + (look.y - H / 2) * (1 - 1 / z), z },
    () => {
      wall(s);
      if (!P) {
        shade(c, 1530, floor - 6, 150);
        for (const [sx, sy, n] of [
          [1448, 0, 0],
          [1560, 0, 1],
          [1504, -56, 1],
          [1614, -56, 0],
          [1560, -112, 0],
        ] as [number, number, 0 | 1][])
          sackMotif(c, sx, floor - 6 + sy, 1.05, n);
        figure(
          c,
          1330,
          floor - 4,
          330,
          INSPECTOR,
          { near: [27, -50], far: [31, -54], flip: true },
          () => {
            soopOfChana(c, 25, -53, 0, f);
          },
        );
      }
      intakeRig(s, P ? 398 : 886, floor - 4, P ? 0.84 : 1);
    },
  );
  foot(s, 'mill', 0, M.sindoor, M.haldi);
}

/* ---------- the line of machines ---------- */

const MACHINES: PublicProductSlug[] = ['everyday-rice', 'chana-dal', 'besan', 'sattu', 'makhana'];
/** Frame at which machine `i` starts to work; each has five frames. */
const startOf = (i: number) => 321 + i * 5;
/** Stands of the five machines at frame `f`: the view travels along the row as they start up. */
function stands(P: boolean, f: number): { x: number; y: number; k: number }[] {
  const gone = dolly(P) * glide(f, 320.5, 346.5, 0.06);
  return MACHINES.map((_, i) =>
    P ? { x: 146 + i * 215 - gone, y: 806, k: 1.03 } : { x: 650 + i * 290 - gone, y: 838, k: 1.34 },
  );
}

/** Point of a machine model (right, towards the back, up) on its picture. */
const spot3 = (x: number, y: number, z: number): [number, number] => [
  x * 100,
  -(z * 98.48 + y * 17.36),
];

/** The machine with its turning, shaking and burning parts. The floor is y = 0. */
function machine(c: Ctx, i: number, f: number, on: number) {
  const turn = f * 0.13;
  const slug = MACHINES[i] as PublicProductSlug;
  if (i < 4) real(c, `m${i as 0 | 1 | 2 | 3}`, 0, 0);
  if (i === 0) {
    const [x, y] = spot3(0.47, -0.72, 2.42);
    real(c, 'pulley', x, y, 1, { rot: turn });
    pile(c, slug, 0, -(4.4 * 98.48), 84, 9, 24, 1, 0.6);
  } else if (i === 1) {
    c.save();
    c.beginPath();
    c.rect(-69, -278, 138, 100);
    c.clip();
    if (on > 0 && !isBare()) {
      // Whole pulses go in between the rollers and come out as matte splits.
      stream(c, slug, 0, -300, -226, 30, f, { n: 12, speed: 6, scale: 0.8, seed: 3 });
      stream(c, slug, 0, -222, -172, 24, f, { n: 12, speed: 9, scale: 0.8, spread: 1.2, seed: 4 });
    }
    for (const d of [-1, 1]) {
      const [x, y] = spot3(d * 0.315, -0.2, 2.31);
      real(c, 'roller', x, y, 1, { rot: d * turn * 1.3 });
    }
    c.restore();
    pile(c, slug, 0, -(4.4 * 98.48), 84, 9, 24, 1, 0.6);
  } else if (i === 2) {
    // Dressed furrows on the runner stone and bolts on its tyre show that it turns.
    const [, top] = spot3(0, 0, 2.61);
    if (!isBare()) {
      c.save();
      c.lineCap = 'round';
      for (let k = 0; k < 10; k++) {
        const a = turn * 0.8 + (k / 10) * TAU;
        const [r0, r1] = [32, 72];
        c.strokeStyle = 'rgba(48,42,36,0.42)';
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(Math.cos(a) * r0, top + Math.sin(a) * r0 * 0.174);
        c.lineTo(Math.cos(a + 0.16) * r1, top + Math.sin(a + 0.16) * r1 * 0.174);
        c.stroke();
      }
      const [, rim] = spot3(0, 0, 2.4);
      for (let k = 0; k < 8; k++) {
        const a = turn * 0.8 + (k / 8) * TAU;
        if (Math.sin(a) < 0.08) continue;
        const [bx, by] = [Math.cos(a) * 86.4, rim + Math.sin(a) * 15];
        const w = 3.6 * Math.max(0.35, Math.sin(a));
        ell(c, bx, by, w, 3.6);
        c.fillStyle = '#9A9DA3';
        c.fill();
        ell(c, bx - w * 0.3, by - 1, w * 0.4, 1.3);
        c.fillStyle = '#E8EAED';
        c.fill();
      }
      c.restore();
    }
    // The feeder stands in front of the far half of the stone, so its spout covers the furrows.
    const [, eye] = spot3(0, 0, 2.7);
    if (!isBare()) {
      const g = c.createLinearGradient(-8, 0, 8, 0);
      g.addColorStop(0, '#70757C');
      g.addColorStop(0.35, '#E4E7EB');
      g.addColorStop(1, '#6A6F76');
      c.fillStyle = g;
      c.fillRect(-8, -292, 16, 292 + eye - 2);
    }
    pile(c, 'chana-dal', 0, -(3.98 * 98.48), 70, 9, 22, 1, 0.6);
  } else if (i === 3) {
    const [, mouth] = spot3(0, -0.66, 2.72);
    c.save();
    ell(c, 0, mouth, 75);
    c.clip();
    real(c, 'drum', 0, mouth - 5, 1, { rot: turn * 0.7 });
    lit(c, 0, mouth + 66, 96, 60, 0.75 * on, '255,140,40');
    for (let k = 0; k < 70; k++) {
      // Chana rides up the drum wall and tumbles back.
      const u = mod(rnd(k, 7) + f * 0.017 * (0.8 + rnd(k, 9) * 0.4), 1);
      const up = u < 0.6;
      const v = up ? u / 0.6 : (u - 0.6) / 0.4;
      const r = 66 - rnd(k, 8) * 22;
      const a = up ? 1.95 - v * 1.75 : 0;
      const bx = up ? Math.cos(a) * r : lerp(Math.cos(0.2) * r, Math.cos(1.95) * r, v);
      const by = up
        ? Math.sin(a) * r
        : lerp(Math.sin(0.2) * r, Math.sin(1.95) * r, v) - Math.sin(v * Math.PI) * 26;
      bit(c, 'chana-dal', bx, mouth + by, 0.78, k + f * 0.09, k);
    }
    c.restore();
    for (let k = 0; k < 9; k++) {
      const [bx, by] = spot3(-0.52 + k * 0.13, -0.1, 1.6);
      flame(
        c,
        bx,
        by + 2,
        7,
        (30 + Math.sin(f * 0.7 + k * 1.9) * 7) * on,
        Math.sin(f * 0.5 + k) * 3,
      );
    }
  } else {
    const dx = Math.sin(f * 1.1) * 2.4 * on;
    const dy = Math.cos(f * 1.1) * 1.1 * on;
    real(c, 'm4-base', 0, 0);
    real(c, 'm4-decks', dx, -100 + dy);
    pile(c, slug, dx, -100 + dy - 2.88 * 98.48, 80, 13, 26, 1, 0.8);
    for (let k = 0; k < 9; k++)
      bit(
        c,
        slug,
        dx + (k - 4) * 16,
        -404 - Math.abs(Math.sin(f * 0.55 + k * 1.4)) * 13 * on,
        0.8,
        k + f * 0.05,
        k,
      );
  }
}

/** Overhead feed pipe with a drop to each machine. */
function feedPipe(c: Ctx, W: number, y: number, drops: { x: number; to: number }[]) {
  const tube = (x0: number, y0: number, w: number, h: number, down: boolean) => {
    if (isBare()) {
      c.beginPath();
      c.rect(x0, y0, w, h);
      inked(c, M.paper, 1.8);
      return;
    }
    const g = down
      ? c.createLinearGradient(x0, 0, x0 + w, 0)
      : c.createLinearGradient(0, y0, 0, y0 + h);
    [
      [0, '#7E858D'],
      [0.24, '#F2F4F6'],
      [0.5, '#B4BAC1'],
      [0.86, '#6D747C'],
      [1, '#8E959D'],
    ].forEach(([p, col]) => g.addColorStop(p as number, col as string));
    c.fillStyle = g;
    c.fillRect(x0, y0, w, h);
  };
  for (const d of drops) {
    tube(d.x - 10, y + 20, 20, d.to - y - 20, true);
    tube(d.x - 15, d.to - 9, 30, 9, false);
  }
  tube(-4, y, W + 8, 27, false);
  for (const d of drops) tube(d.x - 21, y - 4, 42, 35, false);
}

function machineHall(s: Stage) {
  const { c, W, P, f } = s;
  const row = stands(P, f);
  const gone = (stands(P, 0)[0] as { x: number }).x - (row[0] as { x: number }).x;
  wall(s, gone);
  feedPipe(
    c,
    W,
    P ? 206 : 132,
    row.map((m, i) => ({
      x: m.x + (i === 3 ? -42 * m.k : 0),
      to: m.y - [446, 446, 408, 430, 422].map((v) => v * m.k)[i]!,
    })),
  );
  row.forEach((m, i) => {
    const slug = MACHINES[i] as PublicProductSlug;
    const start = startOf(i);
    const col = ease(f, start - 2, start + 3);
    const on = ease(f, start - 1, start + 2);
    // The machine that is starting up is lit from behind.
    const now = on * (i < 4 ? 1 - ease(f, start + 4, start + 7) : 1);
    lit(c, m.x, m.y - 250 * m.k, 250 * m.k, 330 * m.k, now * 0.9, '255,246,214');
    at(c, m.x, m.y, m.k, 0, () => {
      shade(c, 0, -3, 128, 0.5 * col);
      bloomed(c, col, () => machine(c, i, f, on));
      if (col > 0.4)
        stream(c, slug, 0, -92, lerp(-92, -52, seg(f, start, start + 3)), 20, f, {
          n: slug === 'makhana' ? 5 : 16,
          speed: 9,
          scale: slug === 'makhana' ? 0.62 : 0.85,
          seed: i,
        });
      shade(c, 0, 0, 58, 0.5 * col);
      bloomed(c, col, () => katoriSide(c, slug, 0, 2, 48, ease(f, start + 1, start + 10)));
    });
  });
  s.mark?.('machine-line', (row[2] as { x: number }).x, 600, 'background');
  foot(s, 'mill', 0, M.sindoor, M.haldi);
}

/* ---------- seven katoris on linen ---------- */

function linen(s: Stage) {
  const { c, W, H, P } = s;
  const b = P ? { x: 50, y: 128, w: 620, h: 690 } : { x: 34, y: 574, w: 1532, h: 268 };
  still(c, `linen${W}`, 0, 0, W, H, (q) => {
    trellis(q, W, 0, H, M.neelD, M.neelL);
    q.beginPath();
    q.rect(b.x, b.y, b.w, b.h);
    contour(q, '#F3E6CB', 10, M.haldiL);
    inside(q, () => {
      q.save();
      q.globalAlpha = 0.25;
      for (let x = b.x; x < b.x + b.w; x += 9) line(q, x, b.y, x, b.y + b.h, M.earthD, 0.8);
      for (let y = b.y; y < b.y + b.h; y += 9) line(q, b.x, y, b.x + b.w, y, M.earthD, 0.8);
      q.restore();
      for (const [y, d] of [
        [b.y + 14, 1],
        [b.y + b.h - 14, -1],
      ] as const) {
        q.fillStyle = tint(M.sindoor);
        q.fillRect(b.x, y - 5, b.w, 10);
        line(q, b.x, y - 5, b.x + b.w, y - 5, M.ink, 1.4);
        line(q, b.x, y + 5, b.x + b.w, y + 5, M.ink, 1.4);
        for (let x = b.x; x < b.x + b.w; x += 24) {
          poly(q, [
            [x, y + d * 6],
            [x + 12, y + d * 21],
            [x + 24, y + d * 6],
          ]);
          inked(q, ((x - b.x) / 24) % 2 ? M.haldi : M.neel, 1.2);
        }
      }
      if (P)
        for (const [fx, fy, flip] of [
          [118, 340, false],
          [602, 340, true],
          [118, 594, false],
          [602, 594, true],
        ] as [number, number, boolean][])
          fishMotif(q, fx, fy, 0.44, flip, flip ? 1 : 0, 0);
    });
  });
}

/** The seven katoris, filling one after another from the middle outwards. */
function katoriPicture(s: Stage) {
  const { c, W, H, P, f } = s;
  const push = 1 + 0.02 * seg(f, 376, 405);
  const kind = f >= 376 && f <= 405 ? 'hold' : 'subject';
  through(s, { x: W / 2, y: H / 2, z: push }, () => {
    linen(s);
    katoriSpots(P).forEach((p, i) => {
      const slug = KATORI_ORDER[i] as PublicProductSlug;
      const late = Math.abs(i - 3) * 2.4;
      katoriTop(c, slug, p.x, p.y, p.r, ease(f, 354 + late, 367 + late));
      if (i === 3) s.mark?.('katori-makhana', p.x, p.y, kind);
      if (i === 0) s.mark?.('katori-first', p.x, p.y, kind === 'hold' ? 'hold' : 'background');
    });
  });
}

export function drawMill(s: Stage) {
  const { c, W, H, f, P } = s;

  if (f <= 297) {
    // The hall appears through the skylight and spreads; the roof itself barely moves.
    const t = seg(f, 287, 297);
    if (t < 1) millFromAbove(s);
    const reach = Math.hypot(W, H) / 2;
    const feather = reach * 0.5;
    const r = 90 + t * (reach + feather);
    group(s, ease(f, 287, 290), intake, (q) => {
      const g = q.createRadialGradient(W / 2, H / 2, Math.max(0, r - feather), W / 2, H / 2, r + 1);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      q.fillStyle = g;
      q.fillRect(0, 0, W, H);
    });
    return;
  }

  const spot = katoriSpots(P)[3] as { x: number; y: number };
  if (f < 326) intake(s);
  if (f > 315 && f < 356) {
    const first = stands(P, 0)[0] as { x: number; y: number };
    painted(
      s,
      { ink: ease(f, 315, 320), bloom: seg(f, 317, 326), from: [first.x, first.y - 200] },
      machineHall,
    );
  }
  if (f > 345 && f < 406)
    painted(
      s,
      { ink: ease(f, 345, 352), bloom: seg(f, 349, 362), from: [spot.x, spot.y] },
      katoriPicture,
    );
  if (f < 406) {
    spoonPass(s, spot);
    return;
  }
  // The colours drain back to paper around the spoon, and the lab is drawn in their place.
  c.fillStyle = M.paper;
  c.fillRect(0, 0, W, H);
  painted(
    s,
    { ink: 1 - glide(f, 411, 419), bloom: 1 - seg(f, 405, 416), from: [spot.x, spot.y] },
    katoriPicture,
  );
  labScene(s);
  spoonPass(s, spot);
}
