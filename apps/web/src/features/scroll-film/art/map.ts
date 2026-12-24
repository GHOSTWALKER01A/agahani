/** Frames 255-294: the painted map in its Mithila border, then the mill seen from above. */
import {
  type Ctx,
  type Pt,
  type Stage,
  at,
  ease,
  ell,
  glide,
  group,
  lerp,
  line,
  mithilaFrame,
  mod,
  rr,
  seg,
} from './lib';
import {
  M,
  contour,
  dots,
  fishMotif,
  flower,
  frieze,
  hatch,
  inked,
  inside,
  leaf,
  lotus,
  paddyClump,
  painted,
  paper,
  peacock,
  scatter,
  stamp,
  still,
  surya,
  tint,
  treeMotif,
  underField,
  wash,
} from './mithila';
import { truckMotif } from './scenery';
import { truckOnScreen } from './panel';

export interface MapPlace {
  id: string;
  lat: number;
  lng: number;
  /** Frame at which it lights up. */
  on: number;
}
/** District centres, matching BIHAR_JHARKHAND_DISTRICTS in the shared package. */
export const MAP_PLACES: MapPlace[] = [
  { id: 'Garhwa', lat: 24.16, lng: 83.81, on: 264 },
  { id: 'Palamu', lat: 24.04, lng: 84.07, on: 265.1 },
  { id: 'Bhagalpur', lat: 25.24, lng: 86.98, on: 266.2 },
  { id: 'Darbhanga', lat: 26.15, lng: 85.89, on: 267.3 },
  { id: 'Madhubani', lat: 26.35, lng: 86.07, on: 268.4 },
  { id: 'Patna', lat: 25.59, lng: 85.14, on: 269.5 },
];
/**
 * Stand-in position. The Medininagar unit is listed as under setup, so the published film must use
 * and name the mill that is actually running.
 */
export const MILL = { lat: 23.62, lng: 84.72 };

const SX = 112;
const SY = 123;
const PIN_UP = 46;

export interface MapView {
  project: (lng: number, lat: number) => Pt;
  pin: Pt;
}
/** The map holds still: places light up on it instead of the view flying over it. */
export function mapView({ P }: Pick<Stage, 'W' | 'H' | 'P' | 'f'>): MapView {
  const cx = P ? 360 : 800;
  const cy = P ? 463 : 478;
  const project = (lng: number, lat: number): Pt => [
    cx + (lng - 85.8) * SX,
    cy - (lat - 24.75) * SY,
  ];
  const mill = project(MILL.lng, MILL.lat);
  return { project, pin: [mill[0], mill[1] - PIN_UP] };
}

/** Point `t` of the way along the curved route from a district to the mill. */
function route(from: Pt, mill: Pt, t: number): Pt {
  const mx = (from[0] + mill[0]) / 2 - (mill[1] - from[1]) * 0.18;
  const my = (from[1] + mill[1]) / 2 + (mill[0] - from[0]) * 0.1 - 18;
  const u = 1 - t;
  return [
    u * u * from[0] + 2 * u * t * mx + t * t * mill[0],
    u * u * from[1] + 2 * u * t * my + t * t * mill[1],
  ];
}

/** Small painted mill on the map; the roof seen from above follows it. */
function millPin(c: Ctx, x: number, y: number) {
  stamp(c, 'mill-pin', { l: 60, r: 60, t: 74, b: 56 }, x, y, 1, (q) => {
    line(q, 0, 0, 0, 46, M.ink, 7);
    line(q, 0, 0, 0, 44, tint(M.sindoor), 3.4);
    q.beginPath();
    q.rect(16, -58, 12, 34);
    inked(q, M.sindoorL, 2);
    q.beginPath();
    q.rect(-32, -24, 64, 34);
    contour(q, M.white, 5);
    q.beginPath();
    q.moveTo(-42, -22);
    q.lineTo(0, -52);
    q.lineTo(42, -22);
    q.closePath();
    contour(q, M.sindoor, 5, M.haldiL);
    rr(q, -8, -12, 16, 21, 3);
    inked(q, M.neel, 1.6);
    for (const d of [-21, 21]) flower(q, d, -5, 8, M.haldiL, M.sindoor, 6, 1);
  });
}

/** Everything on the map that never moves. */
function mapStill(s: Stage, c: Ctx) {
  const { W, H, P } = s;
  const v = mapView(s);
  paper(c, W, H, 0);
  const fx = P ? 22 : 372;
  const fy = P ? 98 : 82;
  const fw = P ? 676 : 856;
  const fh = P ? 716 : 780;
  if (P) underField(c, W, fy + fh + 34, H, 0, M.neelD, M.sindoorL);
  else {
    // Side panels: a tree of life with birds, like the panels of a painted wall.
    for (const d of [0, 1]) {
      const x0 = d ? fx + fw : 0;
      const w = d ? W - fx - fw : fx;
      wash(c, x0, 0, w, H, d ? M.haldiP : M.dhaanP);
      c.save();
      c.beginPath();
      c.rect(x0, 0, w, H);
      c.clip();
      treeMotif(c, x0 + w / 2, 560, 1.22, d ? 2 : 0);
      peacock(c, x0 + w / 2 + (d ? -34 : 34), 770, 0.95, d === 1);
      for (let i = 0; i < 5; i++) lotus(c, x0 + 44 + i * 72, 842, 0.72);
      c.restore();
    }
    frieze(c, W, 852, 48, 0);
  }

  c.save();
  c.beginPath();
  c.rect(fx, fy, fw, fh);
  c.clip();
  c.translate(fx + 36, 0);
  scatter(c, 0, fw - 72, fy + 50, fy + fh - 60, 30, 53, 78);
  c.restore();
  for (const { code, ring } of s.assets.stateRings) {
    c.beginPath();
    ring.forEach(([lng, lat], i) => {
      const [x, y] = v.project(lng, lat);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
    c.closePath();
    contour(c, code === 'BR' ? M.haldiP : M.dhaanP, 9);
    inside(c, () => {
      if (code === 'BR')
        dots(c, fx, fy, fw, fh, 26, 1.7, tint(M.haldi) === M.paper ? M.ink : M.haldi);
      else hatch(c, fx, fy, fw, fh, 17, tint(M.dhaan) === M.paper ? M.ink : M.dhaanL, 1.4);
    });
  }
  // The Ganga: a painted ribbon with fish swimming down it.
  const river: Pt[] = [
    [83.9, 25.55],
    [84.7, 25.72],
    [85.2, 25.63],
    [86, 25.42],
    [86.6, 25.37],
    [87, 25.27],
    [87.6, 25.32],
    [87.9, 25.05],
  ];
  c.beginPath();
  river.forEach(([lng, lat], i) => {
    const [x, y] = v.project(lng, lat);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  });
  for (const [col, lw] of [
    [M.ink, 21],
    [tint(M.neelL), 16],
    [M.ink, 5],
    [tint(M.neelL), 3],
  ] as const) {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.stroke();
  }

  mithilaFrame(c, fx, fy, fw, fh, P ? 26 : 30);
  const [sx, sy] = P ? [136, 206] : [474, 190];
  ell(c, sx, sy, 72);
  c.fillStyle = M.paper;
  c.fill();
}

function mapPicture(s: Stage) {
  const { c, W, H, P, f } = s;
  const v = mapView(s);
  still(c, `map${W}:${s.assets.stateRings.length}`, 0, 0, W, H, (q) => mapStill(s, q));
  const mill = v.project(MILL.lng, MILL.lat);
  for (const p of MAP_PLACES) {
    const lit = ease(f, p.on, p.on + 2.5);
    const [x, y] = v.project(p.lng, p.lat);
    const arc = seg(f, p.on + 0.5, p.on + 7);
    if (arc > 0) {
      c.beginPath();
      const steps = 26;
      for (let i = 0; i <= steps * arc; i++) {
        const q = route([x, y], mill, i / steps);
        if (i) c.lineTo(q[0], q[1]);
        else c.moveTo(q[0], q[1]);
      }
      c.setLineDash([13, 9]);
      c.strokeStyle = tint(M.sindoor) === M.paper ? M.ink : M.sindoor;
      c.lineWidth = 4;
      c.stroke();
      c.setLineDash([]);
    }
    ell(c, x, y, 7);
    inked(c, M.white, 2.4);
    if (lit > 0)
      at(c, x, y, 0.35 + 0.65 * lit, (1 - lit) * 0.8, () => {
        flower(c, 0, 0, 17, M.haldi, M.sindoor, 10, 1.8);
      });
    if (p.id === 'Bhagalpur') s.mark?.('map', x, y, 'background');
  }

  const [sx, sy] = P ? [136, 206] : [474, 190];
  surya(c, sx, sy, 34, f * 0.004);
  const [qx, qy] = P ? [586, 726] : [1112, 776];
  fishMotif(c, qx, qy, 0.72, true, 0, Math.sin(f * 0.3) * 0.2);
  fishMotif(c, qx - 40, qy - 52, 0.56, false, 1, Math.sin(f * 0.3 + 1) * 0.2);

  // The truck rides the first route, from Garhwa to the mill.
  const g = v.project(83.81, 24.16);
  const ride = glide(f, 262, 276);
  const [tx, ty] = route(g, mill, ride * 0.8);
  s.mark?.('map-truck', tx, ty, 'subject');
  if (f < 281) truckMotif(c, tx - 48, ty + 8, ride * 9, 5, 0.15);
  millPin(c, v.pin[0], v.pin[1]);
  s.mark?.('mill-pin', v.pin[0], v.pin[1], 'subject');
}

/* ---------- the mill from above ---------- */

export const SKYLIGHT = { w: 0.29, h: 0.27 };
/** Roof size on screen. It only breathes a little, so nothing rushes past. */
export function roofSize(s: Pick<Stage, 'P'>, f: number) {
  const k = 1 + 0.1 * ease(f, 278, 297);
  return s.P ? { w: 600 * k, h: 500 * k } : { w: 980 * k, h: 610 * k };
}

function roof(c: Ctx, w: number, h: number) {
  c.beginPath();
  c.rect(-w / 2, -h / 2, w, h);
  contour(c, M.sindoor, 12, M.haldiL);
  inside(c, () => {
    const rows = 12;
    for (let j = 0; j < rows; j++) {
      const y = -h / 2 + (j * h) / rows;
      line(c, -w / 2, y, w / 2, y, M.ink, 1.6);
      for (let x = -w / 2 + (j % 2) * 17; x < w / 2; x += 34) {
        c.beginPath();
        c.arc(x + 17, y, 17, 0, Math.PI);
        c.strokeStyle = M.ink;
        c.lineWidth = 1.6;
        c.stroke();
        c.beginPath();
        c.arc(x + 17, y + 4, 8, 0, Math.PI);
        c.fillStyle = tint(j % 3 ? M.sindoorL : M.haldiL);
        c.fill();
      }
    }
    c.fillStyle = tint(M.neel);
    c.fillRect(-w / 2, -h * 0.02, w, h * 0.04);
  });
  const sw = w * SKYLIGHT.w;
  const sh = h * SKYLIGHT.h;
  c.beginPath();
  c.rect(-sw / 2 - 26, -sh / 2 - 26, sw + 52, sh + 52);
  contour(c, M.neel, 7, M.haldiL);
  for (let i = 0; i < 9; i++)
    for (const d of [-1, 1])
      flower(c, -sw / 2 + (i * sw) / 8, d * (sh / 2 + 13), 9, M.haldiL, M.sindoor, 6, 1.1);
  c.beginPath();
  c.rect(-sw / 2, -sh / 2, sw, sh);
  contour(c, M.haldiP, 7);
  for (const d of [-1, 1]) {
    flower(c, d * w * 0.34, -h * 0.27, 44, M.haldiL, M.neel, 12, 2);
    flower(c, d * w * 0.34, h * 0.27, 44, M.haldiL, M.neel, 12, 2);
  }
}

/** Yard, trees and roof of the mill, shared with the start of chapter 3. */
export function millFromAbove(s: Stage) {
  const { c, W, H, P, f } = s;
  still(c, `land${W}`, 0, 0, W, H, (q) => {
    paper(q, W, H, 0);
    wash(q, 0, 0, W, H, M.dhaanP);
    const step = P ? 92 : 104;
    for (let j = 0; j * 92 < H + 92; j++)
      for (let i = 0; i * step < W + step; i++)
        paddyClump(q, i * step + (j % 2) * (step / 2), j * 92 + 60, 0.42, mod(i + j, 2), 0);
  });
  const { w, h } = roofSize(s, 0);
  const yw = w * 1.17;
  const yh = h * 1.22;
  at(c, W / 2, H / 2, roofSize(s, f).w / w, 0, () =>
    still(c, `roof${W}`, -yw / 2 - 8, -yh / 2 - 8, yw + 16, yh + 16, (q) => {
      q.beginPath();
      q.rect(-yw / 2, -yh / 2, yw, yh);
      contour(q, M.earthL, 9);
      for (let i = 0; i < 22; i++) {
        const x = -yw / 2 + 22 + (i * (yw - 44)) / 21;
        for (const d of [-1, 1])
          leaf(q, x, d * (yh / 2 - 12), 20, 6, d > 0 ? -1.57 : 1.57, M.white, 1.2);
      }
      roof(q, w, h);
    }),
  );
  s.mark?.('skylight', W / 2, H / 2, 'subject');
}

export function drawMap(s: Stage) {
  const { f, W, H } = s;
  const v = mapView(s);
  const from = truckOnScreen(s, 256);
  const start: Pt = [lerp(from[0], W / 2, 0.4), lerp(from[1], H / 2, 0.4)];
  if (f < 286)
    painted(s, { ink: ease(f, 255, 260), bloom: seg(f, 256, 266), from: start }, mapPicture);
  // The mill's own picture spreads out from its pin.
  const t = seg(f, 275, 286);
  if (t <= 0) return;
  const reach = Math.hypot(W, H);
  const soft = reach * 0.24;
  const r = t * (reach + soft);
  group(s, 1, millFromAbove, (c) => {
    const g = c.createRadialGradient(
      v.pin[0],
      v.pin[1],
      Math.max(0, r - soft),
      v.pin[0],
      v.pin[1],
      r + 1,
    );
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  });
}
