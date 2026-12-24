/** Pouches: a drawn stand-in, the real pack artwork once it has loaded, and a turning 3D version. */
import type { PublicProductSlug } from '@agahani/shared';
import { PACK_THEMES } from '@/features/packaging/pouch-frame';
import {
  type Ctx,
  type FilmAssets,
  TAU,
  alpha,
  at,
  clamp,
  ell,
  faded,
  line,
  mix,
  mod,
  poly,
  rnd,
  rr,
  plate,
} from './lib';
import { M, contour, flower, hatch, inked, inside, isBare, tint } from './mithila';
import { bit, column } from './grains';

/** Artwork units, shared with PackFront and PackBack. */
export const PW = 640;
export const PH = 960;
/** Wide enough to cover the printed border on PackFront, which is 54 deep at the top and 40 at the sides. */
export const BORDER = 58;
const ROSETTE = { x: 510, y: 410, r: 82 };

let fonts = { body: 'sans-serif', display: 'serif' };
export function setFilmFonts(next: { body: string; display: string }) {
  fonts = next;
}
export function text(
  c: Ctx,
  str: string,
  x: number,
  y: number,
  size: number,
  col: string,
  o: { display?: boolean; align?: CanvasTextAlign; weight?: number } = {},
) {
  c.font = `${o.weight ?? (o.display ? 400 : 600)} ${size}px ${o.display ? fonts.display : fonts.body}`;
  c.textAlign = o.align ?? 'center';
  c.textBaseline = 'middle';
  c.fillStyle = col;
  c.fillText(str, x, y);
}

function windowPath(c: Ctx) {
  c.beginPath();
  c.moveTo(70, 772);
  c.lineTo(70, 506);
  c.ellipse(320, 506, 250, 150, 0, Math.PI, TAU);
  c.lineTo(570, 772);
  c.closePath();
}

export interface PouchState {
  /** Grain level in the window, 0-1. */
  fill?: number;
  /** White line art printed on the window, 0-1. */
  lineArt?: number;
  /** Printed border drawn round the pack, 0-1. */
  border?: number;
  /** How far the finished artwork has replaced the stand-in, 0-1. */
  art?: number;
  /** Date rosette: 0 = not stamped yet, 1 = settled. */
  stamp?: number;
  zip?: number;
  open?: number;
  /** Loose grain still dropping inside the window; the value is the frame number. */
  air?: number;
}

function outline(c: Ctx, open: number) {
  c.beginPath();
  c.moveTo(14, open ? 40 : 6);
  if (open) c.quadraticCurveTo(320, 40 - 90 * open, 626, 40);
  else c.lineTo(626, 6);
  c.quadraticCurveTo(646, 480, 630, 946);
  c.quadraticCurveTo(320, 970, 10, 946);
  c.quadraticCurveTo(-6, 480, 14, open ? 40 : 6);
  c.closePath();
}

/** Everything on the stand-in that sits under the grain, except its lettering. */
function draftShell(c: Ctx, slug: PublicProductSlug, open: number) {
  const th = PACK_THEMES[slug];
  const pen = isBare() ? M.ink : M.haldiL;
  if (open > 0) {
    // Back wall of the open mouth.
    c.beginPath();
    c.ellipse(320, 40, 304, 34 * open, 0, 0, TAU);
    inked(c, th.crimp, 6);
  }
  // A light edge keeps the blue packs clear of the neel ground.
  outline(c, open);
  contour(c, th.bg, 15, M.haldiL);
  // Border: two rules with temple triangles.
  for (const i of [30, 40]) {
    rr(c, i, i + 34, PW - i * 2, PH - 34 - i * 2, 8);
    c.strokeStyle = pen;
    c.lineWidth = 3;
    c.stroke();
  }
  for (const [y, d] of [
    [76, 1],
    [918, -1],
  ] as const)
    for (let i = 0; i < 23; i++) {
      poly(c, [
        [44 + i * 24, y],
        [56 + i * 24, y + d * 18],
        [68 + i * 24, y],
      ]);
      inked(c, i % 2 ? M.sindoor : M.haldi, 1.6);
    }
  for (const [w, y, lw] of [
    [220, 212, 5],
    [320, 250, 14],
    [170, 288, 8],
    [440, 828, 9],
    [320, 860, 7],
  ] as const) {
    c.globalAlpha *= 0.8;
    line(c, 320 - w / 2, y, 320 + w / 2, y, pen, lw);
    c.globalAlpha /= 0.8;
  }
  windowPath(c);
  c.fillStyle = tint(mix(th.windowBg, th.bg, 0.55));
  c.fill();
}

/** Draws a cached layer of the stand-in, in pack units with a margin for its outline. */
function draftLayer(c: Ctx, key: string, draw: (q: Ctx) => void) {
  const m = 24;
  const w = PW + m * 2;
  const h = PH + m * 2;
  const cv = plate(`${key}${isBare() ? ':ink' : ''}`, w, h, 0.9, (q) => {
    q.translate(m, m);
    draw(q);
  });
  c.drawImage(cv, -m, -m, w, h);
}

/** Size of the grain in a pack's window, close to life for a one-kilo pack. */
const grainScale = (slug: PublicProductSlug) => (slug === 'makhana' ? 2 : 1.7);

/** Painted stand-in: what shows while a pouch fills, and before the real artwork has loaded. */
function draftFront(c: Ctx, slug: PublicProductSlug, st: PouchState) {
  const fill = st.fill ?? 1;
  const lineArt = st.lineArt ?? 1;
  const open = st.open ?? 0;
  // The mouth closes over a few frames; before and after that the pack itself never changes.
  if (open > 0 && open < 1) draftShell(c, slug, open);
  else draftLayer(c, `shell-${slug}-${open}`, (q) => draftShell(q, slug, open));
  const top = 772 - 416 * fill;
  const k = grainScale(slug);
  if (fill > 0) {
    const deep = 430;
    c.save();
    c.beginPath();
    c.rect(60, top + 10, 520, deep);
    c.clip();
    windowPath(c);
    c.clip();
    column(c, slug, 64, 772 - deep, 512, deep, k);
    c.restore();
  }
  // Loose grains are kept inside the window by their positions; clipping each one is slow.
  if (fill > 0) {
    const half = 250 * Math.sqrt(1 - clamp((506 - top) / 150) ** 2) - 20;
    for (let i = 0; i < 17; i++) {
      const x = 80 + i * 30;
      if (Math.abs(x - 320) < half)
        bit(c, slug, x, top + 10 + (i % 3) * 7, k, i * 1.7, (i % 2) as 0 | 1);
    }
  }
  if (st.air !== undefined)
    for (let i = 0; i < 14; i++) {
      const y = 400 + mod(rnd(i, 25) * 420 + st.air * 13, Math.max(30, top - 400));
      if (y < top + 20)
        bit(c, slug, 320 + (rnd(i, 26) - 0.5) * 300, y, k * 0.95, i, (i % 2) as 0 | 1);
    }
  if (lineArt > 0) {
    c.save();
    c.strokeStyle = isBare() ? M.ink : '#FFFFFF';
    c.lineWidth = 6;
    c.lineCap = 'round';
    [120, 190, 262, 380, 452, 524].forEach((sx, i) => {
      const g = clamp(lineArt * 1.6 - i * 0.1);
      if (g <= 0) return;
      const lean = i < 3 ? 26 : -26;
      c.beginPath();
      c.moveTo(sx, 772);
      c.quadraticCurveTo(sx, 772 - 150 * g, sx + lean * g, 772 - 250 * g);
      c.stroke();
      for (let k = 1; k <= 5; k++) {
        if (g < 0.3 + k * 0.12) continue;
        const yy = 772 - 250 * (0.4 + k * 0.12);
        ell(c, sx + lean * (0.4 + k * 0.1) + (k % 2 ? 13 : -13), yy, 11, 5, k % 2 ? -0.6 : 0.6);
        c.stroke();
      }
    });
    c.restore();
  }
  draftLayer(c, 'window-frame', (q) => {
    windowPath(q);
    contour(q, null, 14, M.haldiL);
  });
  text(c, 'अगहनी', 320, 150, 56, isBare() ? M.ink : '#F6EFDF', { display: true });
}

/** Front of a pouch in 640x960 units, top-left at the origin. */
export function pouchFront(
  c: Ctx,
  slug: PublicProductSlug,
  assets: FilmAssets,
  st: PouchState = {},
) {
  const border = st.border ?? 1;
  const stamped = st.stamp ?? 1;
  const img = isBare() ? undefined : assets.packFront[slug];
  const art = img ? (st.art ?? 1) : 0;
  if (art < 1 || (st.open ?? 0) > 0) draftFront(c, slug, st);
  if (img && art > 0) {
    faded(c, art, () => {
      // The artwork's window is clear, so the grain behind it shows through its gloss and line art.
      const deep = 430;
      c.save();
      windowPath(c);
      c.clip();
      column(c, slug, 64, 772 - deep, 512, deep, grainScale(slug));
      c.restore();
      c.save();
      if (stamped < 1) {
        // Leave the rosette off until it is stamped.
        c.beginPath();
        c.rect(0, 0, PW, PH);
        c.ellipse(ROSETTE.x, ROSETTE.y, ROSETTE.r, ROSETTE.r, 0, 0, TAU, true);
        c.clip('evenodd');
      }
      c.drawImage(img, 0, 0, PW, PH);
      c.restore();
    });
  }
  if (border < 1) borderProgress(c, PACK_THEMES[slug].bg, border);
  if (stamped > 0 && stamped < 1) rosette(c, img, stamped);
  else if (stamped >= 1 && art < 1) rosette(c, undefined, 1);

  if (st.zip !== undefined && st.zip > 0 && st.zip < 1) {
    line(c, 30, 40, 610, 40, alpha('#FFFFFF', 0.35), 5);
    line(c, 30, 40, 30 + 580 * st.zip, 40, M.haldiL, 10);
    flower(c, 30 + 580 * st.zip, 40, 34, M.haldiL, M.sindoor, 10, 2);
  }
}

function rosette(c: Ctx, img: CanvasImageSource | undefined, stamp: number) {
  const { x, y, r } = ROSETTE;
  const settle = stamp < 0.7 ? 1.55 - 0.57 * (stamp / 0.7) : 0.98 + 0.02 * ((stamp - 0.7) / 0.3);
  const rot = stamp < 1 ? -0.14 * (1 - stamp) : 0;
  faded(c, clamp(stamp * 2.2), () => {
    at(c, x, y, settle, rot, () => {
      if (img) {
        c.save();
        ell(c, 0, 0, r);
        c.clip();
        c.drawImage(img, -x, -y, PW, PH);
        c.restore();
      } else {
        flower(c, 0, 0, 82, M.haldi, M.sindoor, 20, 2);
        ell(c, 0, 0, 62);
        contour(c, M.sindoor, 8, M.haldiL);
        const pen = isBare() ? M.ink : M.white;
        line(c, -30, -14, 30, -14, pen, 6);
        line(c, -40, 8, 40, 8, pen, 12);
        line(c, -22, 30, 22, 30, pen, 6);
      }
    });
  });
}

/** Covers the part of the printed border the kalam has not reached yet. */
function borderProgress(c: Ctx, bg: string, t: number) {
  const run = kalamAt(t);
  c.fillStyle = bg;
  const B = BORDER;
  const sides: [number, () => void][] = [
    [0, () => c.fillRect(B + (PW - B) * run.part(0), 0, (PW - B) * (1 - run.part(0)), B)],
    [1, () => c.fillRect(PW - B, B + (PH - B) * run.part(1), B, (PH - B) * (1 - run.part(1)))],
    [2, () => c.fillRect(0, PH - B, (PW - B) * (1 - run.part(2)), B)],
    [3, () => c.fillRect(0, 0, B, (PH - B) * (1 - run.part(3)))],
  ];
  for (const [, draw] of sides) draw();
}

/** Where the pen tip is, in artwork units, for a border progress of 0-1. */
export function kalamAt(t: number) {
  const total = 2 * (PW + PH);
  const ends = [PW / total, (PW + PH) / total, (2 * PW + PH) / total, 1];
  const part = (i: number) => {
    const a = i === 0 ? 0 : (ends[i - 1] as number);
    return clamp((t - a) / ((ends[i] as number) - a));
  };
  const h = BORDER / 2;
  let x = h + (PW - BORDER) * part(0);
  let y = h;
  if (part(0) >= 1) y = h + (PH - BORDER) * part(1);
  if (part(1) >= 1) x = PW - h - (PW - BORDER) * part(2);
  if (part(2) >= 1) y = PH - h - (PH - BORDER) * part(3);
  return { x, y, part };
}

export function pouchBack(c: Ctx, assets: FilmAssets) {
  if (assets.packBack) {
    c.drawImage(assets.packBack, 0, 0, PW, PH);
    return;
  }
  outline(c, 0);
  inked(c, PACK_THEMES.makhana.bg, 8);
  rr(c, 70, 90, 500, 780, 14);
  contour(c, '#F6EFDF', 10, M.haldiL);
  for (let i = 0; i < 17; i++)
    line(c, 100, 140 + i * 42, i % 3 ? 400 : 520, 140 + i * 42, alpha(M.ink, 0.4), 8);
  rr(c, 440, 250, 110, 110, 4);
  inked(c, '#FFFFFF', 4);
  inside(c, () => hatch(c, 440, 250, 110, 110, 9, M.ink, 4));
}

/** Places a flat pouch: centre x, centre y, height in frame pixels. */
export function placePouch(c: Ctx, x: number, y: number, h: number, rot: number, draw: () => void) {
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.scale(h / PH, h / PH);
  c.translate(-PW / 2, -PH / 2);
  draw();
  c.restore();
}

/**
 * Pouch turned by `deg` about its upright axis: 0 = front, 180 = back. The pack is a slim cushion,
 * drawn as upright slices so the printed artwork foreshortens properly.
 */
export function pouchTurn(
  c: Ctx,
  x: number,
  y: number,
  h: number,
  deg: number,
  front: CanvasImageSource,
  back: CanvasImageSource,
  size: { w: number; h: number },
) {
  const w = (h * PW) / PH;
  const a = (deg * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const D = w * 5.2;
  const puff = w * 0.085;
  const N = 44;
  const pt = (u: number, side: 1 | -1) => {
    const px = u * w;
    const pz = -side * puff * Math.cos(Math.PI * u);
    const X = px * ca - pz * sa;
    const Z = px * sa + pz * ca;
    const k = D / (D + Z);
    return { X: X * k, k, Z };
  };
  const slices: { z: number; draw: () => void }[] = [];
  for (const side of [1, -1] as const) {
    const img = side === 1 ? front : back;
    for (let i = 0; i < N; i++) {
      const u0 = i / N - 0.5;
      const u1 = (i + 1) / N - 0.5;
      const p0 = pt(u0, side);
      const p1 = pt(u1, side);
      const width = (p1.X - p0.X) * side;
      if (width <= 0.02) continue;
      const k = (p0.k + p1.k) / 2;
      const left = Math.min(p0.X, p1.X);
      // The back is printed facing out, so it reads left to right when turned round.
      const srcU = side === 1 ? i : N - 1 - i;
      const lit = clamp(width / ((w / N) * 1.02));
      slices.push({
        z: (p0.Z + p1.Z) / 2,
        draw: () => {
          const sw = size.w / N;
          c.drawImage(
            img,
            srcU * sw,
            0,
            sw,
            size.h,
            x + left - 0.35,
            y - (h * k) / 2,
            width + 0.9,
            h * k,
          );
          if (lit < 0.985) {
            c.fillStyle = `rgba(10,14,34,${((1 - lit) * 0.6).toFixed(3)})`;
            c.fillRect(x + left - 0.35, y - (h * k) / 2, width + 0.9, h * k);
          }
        },
      });
    }
  }
  slices.sort((p, q) => q.z - p.z).forEach((sl) => sl.draw());
}
