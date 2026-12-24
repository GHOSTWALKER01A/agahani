/** Props and layout helpers for the painted chapters: carts, trucks, sacks, tools and the scene camera. */
import { type Ctx, type Pt, type Stage, TAU, at, ell, line, poly, rnd, rr } from './lib';
import {
  M,
  contour,
  fishMotif,
  flower,
  frieze,
  hatch,
  inked,
  inside,
  isBare,
  leaf,
  stamp,
  still,
  tint,
  underField,
} from './mithila';
import { type Look, figure } from './figures';
import { bit } from './grains';
import { real } from './real';

/** Flat camera: the painting point (x, y) sits in the middle of the frame at scale z. */
export interface View {
  x: number;
  y: number;
  z: number;
}
/** Draws in painting coordinates. `draw` gets the visible left, right, top and bottom edges. */
export function through(
  s: Stage,
  v: View,
  draw: (q: Stage, x0: number, x1: number, y0: number, y1: number) => void,
) {
  const hw = s.W / 2 / v.z;
  const hh = s.H / 2 / v.z;
  s.c.save();
  s.c.translate(s.W / 2, s.H / 2);
  s.c.scale(v.z, v.z);
  s.c.translate(-v.x, -v.y);
  draw(s, v.x - hw, v.x + hw, v.y - hh, v.y + hh);
  s.c.restore();
}
/** Runs a helper that paints from 0 to `width` so that it covers x0 to x1 instead. */
export function across(
  c: Ctx,
  x0: number,
  x1: number,
  draw: (width: number, offset: number) => void,
) {
  c.save();
  c.translate(x0, 0);
  draw(x1 - x0, x0);
  c.restore();
}

/** Ink edge between two bands of a scene. */
export function rule(c: Ctx, x0: number, x1: number, y: number) {
  line(c, x0, y, x1, y, M.ink, 3);
  line(c, x0, y + 6, x1, y + 6, M.ink, 1.4);
}

/** Room on each side for the slow sideways drift. */
export const EDGE = 170;

/** Frame under a scene: border band, plus a patterned field where phone cards sit. */
export function foot(s: Stage, id: string, dx: number, base: string, motif: string) {
  const { c, W, H, P } = s;
  const y = P ? 812 : 846;
  still(
    c,
    `foot-${id}${W}`,
    -EDGE,
    y,
    W + EDGE * 2,
    H - y,
    (q) => {
      q.translate(-EDGE, 0);
      if (P) underField(q, W + EDGE * 2, y + 52, H, 0, base, motif);
      frieze(q, W + EDGE * 2, y, P ? 52 : 54, 0);
    },
    dx,
  );
}

/* ---------- people of the film ---------- */

export const RAMNATH: Look = {
  id: 'ramnath',
  wear: 'dhoti',
  main: M.white,
  second: M.neelL,
  edge: M.sindoor,
  head: 'gamcha',
  headCol: M.sindoor,
};
export const SUNITA: Look = {
  id: 'sunita',
  wear: 'sari',
  main: M.haldi,
  second: M.sindoor,
  edge: M.haldiP,
  head: 'pallu',
};
export const KAVITA: Look = {
  id: 'kavita',
  wear: 'sari',
  main: M.sindoor,
  second: M.dhaan,
  edge: M.haldiL,
  head: 'pallu',
  wading: true,
};
export const HELPER_SARI: Look = {
  id: 'helper-sari',
  wear: 'sari',
  main: M.dhaan,
  second: M.haldi,
  edge: M.haldiP,
  head: 'pallu',
};
export const WADER: Look = { ...HELPER_SARI, id: 'wader', main: M.neel, wading: true };
export const LOADER: Look = {
  id: 'loader',
  wear: 'dhoti',
  main: M.haldiP,
  second: M.dhaanL,
  edge: M.neel,
  head: 'gamcha',
  headCol: M.haldi,
};
/** Second pair of hands in the loading chain. */
export const HAND: Look = {
  id: 'hand',
  wear: 'dhoti',
  main: M.neelL,
  second: M.sindoorL,
  edge: M.neel,
  head: 'gamcha',
  headCol: M.white,
};
/** Stands in the truck, so only the upper half shows. */
export const STOWER_LOOK: Look = { ...LOADER, id: 'stower', second: M.haldi, headCol: M.sindoor };
export const CLERK: Look = {
  id: 'clerk',
  wear: 'kurta',
  main: M.neel,
  second: M.white,
  edge: M.sindoor,
  head: 'short',
  headCol: M.neel,
};
export const MILLER: Look = {
  id: 'miller',
  wear: 'dhoti',
  main: M.neelL,
  second: M.white,
  edge: M.neel,
  head: 'gamcha',
  headCol: M.dhaan,
};
export const INSPECTOR: Look = {
  id: 'inspector',
  wear: 'sari',
  main: M.neel,
  second: M.haldiL,
  edge: M.haldiP,
  head: 'bun',
};
/** White lab coat. */
export const ANALYST: Look = {
  id: 'analyst',
  wear: 'kurta',
  main: M.white,
  second: M.white,
  edge: M.neel,
  head: 'bun',
  headCol: M.neelL,
};
export const SHOPKEEPER: Look = {
  id: 'shopkeeper',
  wear: 'sari',
  main: M.dhaanL,
  second: M.sindoor,
  edge: M.haldiP,
  head: 'bun',
};
export const RIDER: Look = {
  id: 'rider',
  wear: 'kurta',
  main: M.neel,
  second: M.neel,
  edge: M.haldi,
  head: 'helmet',
  headCol: M.sindoor,
};
export const RIDER_SEATED: Look = { ...RIDER, id: 'rider-seated', wading: true };
export const MOTHER: Look = {
  id: 'mother',
  wear: 'sari',
  main: M.sindoor,
  second: M.haldi,
  edge: M.haldiP,
  head: 'bun',
};
export const CHILD: Look = {
  id: 'child',
  wear: 'kurta',
  main: M.haldi,
  second: M.haldiL,
  edge: M.dhaan,
  head: 'bun',
};
const DRIVER: Look = { ...LOADER, id: 'driver', second: M.haldiL, wading: true };

/** Hand position that puts a figure's hand on the frame point (tx, ty). */
export function reach(x: number, y: number, h: number, flip: boolean, tx: number, ty: number): Pt {
  return [((flip ? x - tx : tx - x) / h) * 100, ((ty - y) / h) * 100];
}

/* ---------- things people hold (hundredths of the body height) ---------- */

/** A hand-held thing, painted once in body units and then reused. */
const FINE = 7;
function prop(
  c: Ctx,
  id: string,
  x: number,
  y: number,
  rot: number,
  draw: (c: Ctx) => void,
  size = 1,
) {
  const r = 34 * FINE;
  stamp(
    c,
    `prop-${id}`,
    { l: r, r, t: r, b: r },
    x,
    y,
    size / FINE,
    (q) => {
      q.scale(FINE, FINE);
      draw(q);
    },
    { rot },
  );
}

export function sickle(c: Ctx, x: number, y: number) {
  prop(c, 'sickle', x, y, -0.5, (c) => {
    c.beginPath();
    c.moveTo(3, 0);
    c.quadraticCurveTo(22, 3, 20, -15);
    c.quadraticCurveTo(17, -2, 3, -3);
    c.closePath();
    inked(c, M.neelL, 0.9);
    line(c, -4, 0, 4, -1.4, M.ink, 3.6);
    line(c, -3.6, 0, 3.6, -1.4, tint(M.earth), 2.2);
  });
}

/** Handful of cut paddy. */
export function handful(c: Ctx, x: number, y: number) {
  prop(c, 'handful', x, y, 0.2, (c) => {
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(i * 0.7, 9);
      c.quadraticCurveTo(i * 1.4, -9, i * 3.4, -21);
      c.strokeStyle = M.ink;
      c.lineWidth = 1.5;
      c.stroke();
      c.strokeStyle = tint(M.dhaanL);
      c.lineWidth = 0.7;
      c.stroke();
      for (let g = 0; g < 5; g++) {
        ell(c, i * (3.4 + g * 0.35), -22 + g * 2.8, 1.25, 1.9, i * 0.15);
        inked(c, g % 2 ? M.haldi : M.haldiL, 0.45);
      }
    }
    rr(c, -3.4, -1, 6.8, 3.2, 1);
    inked(c, M.sindoor, 0.6);
  });
}

/** Soop: the bamboo winnowing tray. */
export function soop(c: Ctx, x: number, y: number, tilt: number) {
  prop(c, 'soop', x, y, tilt, (c) => {
    c.beginPath();
    c.moveTo(-15, -4);
    c.quadraticCurveTo(2, -8, 17, -5.5);
    c.lineTo(18, 4);
    c.quadraticCurveTo(0, 8, -15, 6);
    c.closePath();
    contour(c, M.haldiL, 2.4);
    inside(c, () => {
      hatch(c, -16, -8, 36, 16, 2.6, M.ink, 0.4);
      hatch(c, -16, -8, 36, 16, 2.6, M.ink, 0.4, -1);
    });
  });
}

/** Winnowing tray with loose chana on it, hopping a little as it is shaken. */
export function soopOfChana(c: Ctx, x: number, y: number, tilt: number, f: number) {
  soop(c, x, y, tilt);
  at(c, x, y, 1, tilt, () => {
    for (let i = 0; i < 30; i++) {
      const hop = Math.abs(Math.sin(f * 0.2 + i)) * 0.8;
      bit(c, 'chana-dal', rnd(i, 41) * 28 - 13, rnd(i, 42) * 6 - 2.6 - hop, 0.19, i, i);
    }
  });
}

/** Bamboo basket for makhana seed. */
export function basket(c: Ctx, x: number, y: number, size = 1) {
  prop(
    c,
    'basket',
    x,
    y,
    0,
    (c) => {
      for (let i = 0; i < 9; i++) {
        ell(c, -10 + i * 2.5, -7 - (i % 3) * 1.6, 2.1);
        inked(c, i % 2 ? M.ink : M.earthD, 0.5);
      }
      c.beginPath();
      c.moveTo(-14.5, -6.5);
      c.quadraticCurveTo(-13, 9, -6, 9.5);
      c.lineTo(6, 9.5);
      c.quadraticCurveTo(13, 9, 14.5, -6.5);
      c.closePath();
      contour(c, M.earthL, 2.2);
      inside(c, () => {
        hatch(c, -16, -7, 32, 18, 3, M.ink, 0.5);
        hatch(c, -16, -7, 32, 18, 3, M.ink, 0.5, -1);
        c.fillStyle = tint(M.sindoor);
        c.fillRect(-16, -1.4, 32, 3);
      });
    },
    size,
  );
}

/* ---------- sacks, wheels and vehicles (pixels, standing on y = 0) ---------- */

/** Full jute sack, 110 wide and about 66 high at scale 1. */
export function sackMotif(c: Ctx, x: number, y: number, k: number, kind: 0 | 1 = 0, rot = 0) {
  real(c, kind ? 'sack1' : 'sack0', x, y, k, { rot });
}

export function wheel(c: Ctx, x: number, y: number, r: number, turn: number, rim: string) {
  stamp(
    c,
    `wheel-${rim}`,
    { l: 70, r: 70, t: 70, b: 70 },
    x,
    y,
    r / 64,
    (q) => {
      ell(q, 0, 0, 62);
      inked(q, '#3A3F5E', 3.4);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU;
        line(
          q,
          Math.cos(a) * 51,
          Math.sin(a) * 51,
          Math.cos(a) * 60,
          Math.sin(a) * 60,
          tint(M.haldiL),
          2.6,
        );
      }
      ell(q, 0, 0, 47);
      inked(q, rim, 2.6);
      flower(q, 0, 0, 43, M.haldiL, M.sindoor, 10, 2);
    },
    { rot: turn },
  );
}

/** Tractor pulling an open trolley to the right. The hitch is at x = 0; its sacks are drawn first. */
export function tractorTrolley(c: Ctx, x: number, y: number, turn: number) {
  at(c, x, y, 1, 0, () => {
    line(c, -30, -84, 40, -84, M.ink, 11);
    line(c, -30, -84, 40, -84, tint(M.haldi), 5);
    stamp(c, 'trolley', { l: 370, r: 10, t: 196, b: -50 }, 0, 0, 1, (q) => {
      q.beginPath();
      q.rect(-356, -184, 346, 108);
      contour(q, M.dhaan, 8, M.haldiL);
      for (let i = 0; i < 4; i++) {
        const px = -313 + i * 87;
        rr(q, px - 34, -168, 68, 76, 6);
        inked(q, M.haldiP, 2);
        flower(q, px, -130, 28, i % 2 ? M.sindoorL : M.neelL, M.haldi, 10, 1.6);
      }
    });
    wheel(c, -262, -50, 50, turn * 1.6, M.neel);
    wheel(c, -104, -50, 50, turn * 1.6, M.neel);
    figure(c, 84, -20, 236, DRIVER, { near: [30, -58], far: [32, -60] });
    stamp(c, 'tractor', { l: 10, r: 360, t: 250, b: -30 }, 0, 0, 1, (q) => {
      line(q, 150, -154, 172, -190, M.ink, 8);
      ell(q, 174, -192, 7, 24, 0.5);
      inked(q, M.haldi, 2.4);
      line(q, 262, -168, 262, -232, M.ink, 12);
      line(q, 262, -168, 262, -230, tint(M.haldi), 6);
      q.beginPath();
      q.moveTo(28, -62);
      q.lineTo(28, -112);
      q.quadraticCurveTo(80, -150, 142, -116);
      q.lineTo(150, -166);
      q.lineTo(318, -166);
      q.quadraticCurveTo(342, -160, 340, -62);
      q.closePath();
      contour(q, M.sindoor, 8, M.haldiL);
      inside(q, () => {
        hatch(q, 160, -150, 130, 26, 9, tint(M.haldiL), 2);
        for (let i = 0; i < 4; i++) flower(q, 176 + i * 38, -98, 16, M.haldiL, M.neel, 8, 1.4);
        q.fillStyle = tint(M.neel);
        q.fillRect(308, -168, 40, 110);
        for (let i = 0; i < 7; i++)
          line(q, 312, -152 + i * 14, 340, -152 + i * 14, tint(M.haldiL), 3);
      });
    });
    wheel(c, 92, -78, 78, turn, M.haldi);
    wheel(c, 286, -46, 46, turn * 1.7, M.haldi);
  });
}

/** Painted goods truck facing right. The back of the load bed is at x = 0. */
export function truckMotif(c: Ctx, x: number, y: number, turn: number, sacks: number, k = 1) {
  at(c, x, y, k, 0, () => {
    for (let i = 0; i < Math.min(sacks, 9); i++) {
      const row = i < 5 ? 0 : 1;
      const n = row ? i - 5 : i;
      sackMotif(c, 54 + n * 82 + row * 41, -232 - row * 60, 0.86, (i % 2) as 0 | 1);
    }
    stamp(c, 'truck', { l: 12, r: 660, t: 352, b: -30 }, 0, 0, 1, (q) => {
      // Cab with its painted crown.
      q.beginPath();
      q.moveTo(446, -58);
      q.lineTo(446, -300);
      q.quadraticCurveTo(520, -346, 590, -300);
      q.lineTo(610, -190);
      q.quadraticCurveTo(642, -180, 642, -58);
      q.closePath();
      contour(q, M.haldi, 9, M.white);
      q.beginPath();
      q.moveTo(478, -276);
      q.lineTo(572, -276);
      q.lineTo(588, -192);
      q.lineTo(478, -192);
      q.closePath();
      contour(q, M.neelL, 6);
      for (let i = 0; i < 6; i++)
        leaf(q, 462 + i * 24, -302, 24, 7, -Math.PI / 2, i % 2 ? M.sindoor : M.dhaanL, 1.6);
      flower(q, 540, -128, 34, M.sindoor, M.haldiL, 10, 2);
      ell(q, 626, -104, 12);
      inked(q, M.white, 2.4);
      q.fillStyle = tint(M.sindoor);
      q.fillRect(450, -80, 186, 12);
      // Load bed: fish and lotus panels.
      q.beginPath();
      q.rect(0, -240, 440, 176);
      contour(q, M.neel, 9, M.haldiL);
      rr(q, 22, -218, 396, 100, 8);
      inked(q, M.haldiP, 2.4);
      for (const [fx, flip] of [
        [92, false],
        [348, true],
      ] as const)
        fishMotif(q, fx, -168, 0.82, flip, flip ? 1 : 0, 0);
      flower(q, 220, -168, 40, M.sindoorL, M.haldi, 12, 2);
      for (let i = 0; i < 18; i++) {
        poly(q, [
          [8 + i * 23.6, -70],
          [19.8 + i * 23.6, -100],
          [31.6 + i * 23.6, -70],
        ]);
        inked(q, i % 2 ? M.haldi : M.sindoor, 1.4);
      }
    });
    wheel(c, 92, -54, 54, turn, M.sindoor);
    wheel(c, 214, -54, 54, turn, M.sindoor);
    wheel(c, 540, -54, 54, turn, M.sindoor);
  });
}

/** Paper weight slip. Its lines are marks, not figures: the real numbers are page text. */
export function slip(c: Ctx, x: number, y: number, k: number, rot: number) {
  at(c, x, y, k, rot, () => {
    poly(c, [
      [-13, -18],
      [13, -18],
      [13, 16],
      [6.5, 20],
      [0, 16],
      [-6.5, 20],
      [-13, 16],
    ] as Pt[]);
    inked(c, M.white, 1.6);
    if (!isBare()) line(c, -9, -12, 9, -12, M.sindoor, 3);
    for (const v of [-5, 1, 7]) line(c, -9, v, 7, v, M.ink, 1.3);
  });
}
