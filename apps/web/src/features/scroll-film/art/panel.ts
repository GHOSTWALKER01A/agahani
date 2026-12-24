/**
 * Frames 143-258: one tall painted panel with two registers. The Darbhanga pond is below. Above it is
 * the road, where the trolley rolls on to the scale, the weight runs up, the slip is handed over, the
 * sacks pass from hand to hand to the truck, and the view follows the truck away.
 */
import {
  type Ctx,
  type Pt,
  type Stage,
  at,
  clamp,
  ease,
  ell,
  faded,
  glide,
  lerp,
  line,
  mod,
  poly,
  rnd,
  seg,
} from './lib';
import {
  M,
  contour,
  fishMotif,
  flower,
  frieze,
  hutMotif,
  inked,
  inside,
  isBare,
  hatch,
  lilyLeaf,
  lotus,
  paddyClump,
  paper,
  parrot,
  scatter,
  still,
  surya,
  swing,
  tint,
  treeMotif,
  wash,
  water,
} from './mithila';
import { figure } from './figures';
import { text } from './pouch';
import { bar, digits, real, shade } from './real';
import {
  CLERK,
  HAND,
  KAVITA,
  LOADER,
  RAMNATH,
  STOWER_LOOK,
  type View,
  WADER,
  across,
  basket,
  reach,
  sackMotif,
  slip,
  through,
  tractorTrolley,
  truckMotif,
} from './scenery';

const BANK = 336;
/** Border band between the two registers. */
const BAND = 58;
const ROAD_TOP = -190;
/** Where the wheels stand. */
const ROAD = -132;
/** Middle of the weighing platform, and the hitch of the trolley once it has stopped on it. */
const PLATE = 652;
const STOP = 660;
/** Back of the truck's load bed while it waits, on the far lane, close to the trolley's hitch. */
const TRUCK = 760;
const FAR = ROAD - 26;

/** Frames of the yard: in, weighed, slip, loaded, away. */
const WEIGH = [213, 220] as const;
const SLIP = [218, 226] as const;
const LOAD = 222;
const LEAVE = 241;

/** First frame of the climb from the pond to the road. */
const climbFrom = (P: boolean) => (P ? 166 : 177);

export function panelView({ P }: Pick<Stage, 'P'>, f: number): View {
  const up = glide(f, climbFrom(P), P ? 214 : 212, P ? 0.08 : 0.12);
  const walk = clamp(f, 143, 190) - 170;
  // It leans in while the weight runs up, then follows the truck out of the yard and rises.
  const lean = glide(f, 212, 220) * (1 - glide(f, 222, 233));
  const rise = glide(f, LEAVE, 258);
  const away = f > LEAVE ? (f - LEAVE) ** 1.35 * 8 : 0;
  if (P) {
    return {
      x: lerp(360 + walk * 2, 690, up) + 235 * glide(f, 206, 240, 0.12) + 30 * lean + away * 0.8,
      y: lerp(640, -190, up) - 70 * lean - 40 * rise,
      // Drawing back a little behind the climb keeps the road from rushing in.
      z: lerp(1, 0.7, glide(f, 172, 216, 0.3)) + 0.07 * lean - 0.05 * rise,
    };
  }
  return {
    x: lerp(800 + walk * 3, 1000, up) + 22 * lean + away,
    y: lerp(450, -412, up) - 34 * lean - 30 * rise,
    z: lerp(1, 1.04, up) + 0.04 * lean - 0.1 * rise,
  };
}

const START = 380;
const trolleyX = (f: number) => lerp(START, STOP, glide(f, 186, 211, 0.2));
export const truckX = (f: number) => TRUCK + (f > LEAVE ? (f - LEAVE) ** 1.4 * 10 : 0);
/** Where the truck is on screen, so the map's colours can spread from it. */
export function truckOnScreen(s: Pick<Stage, 'P' | 'W' | 'H'>, f: number): [number, number] {
  const v = panelView(s, f);
  return [s.W / 2 + (truckX(f) + 320 - v.x) * v.z, s.H / 2 + (FAR - 150 - v.y) * v.z];
}

/**
 * The still parts of each register are painted once, in pieces 640 wide. Neighbours overlap by a
 * hair so no seam shows while the view scales.
 */
const PIECE = 640;
function pieces(
  s: Stage,
  id: string,
  x0: number,
  x1: number,
  top: number,
  bottom: number,
  draw: (c: Ctx, a: number, b: number) => void,
) {
  for (let i = Math.floor(x0 / PIECE); i * PIECE < x1; i++) {
    const a = i * PIECE;
    still(s.c, `${id}${s.W}:${i}`, a, top, PIECE + 2, bottom - top, (q) =>
      draw(q, a - 4, a + PIECE + 6),
    );
  }
}

/* ---------- the pond ---------- */
const CELL = 158;
/** Leaves, lotus and fish on a loose grid, leaving open water around Kavita. */
function floating(
  s: Stage,
  x0: number,
  x1: number,
  y1: number,
  draw: (x: number, y: number, k: number, id: number, pick: number) => void,
) {
  const { P } = s;
  const kx = P ? 390 : 670;
  for (let j = 0; BANK + 70 + j * 92 < y1 + 60; j++)
    for (let i = Math.floor(x0 / CELL) - 1; i * CELL < x1 + CELL; i++) {
      const id = i * 17 + j * 5;
      const x = i * CELL + (j % 2) * 79 + (rnd(id, 71) - 0.5) * 46;
      const y = BANK + 76 + j * 92 + (rnd(id, 72) - 0.5) * 26;
      if (Math.abs(x - kx) > (P ? 190 : 260) || y < BANK + 90 || y > (P ? 808 : 866))
        draw(x, y, 0.62 + j * 0.06, id, rnd(id, 73));
    }
}

function pondStill(s: Stage, c: Ctx, x0: number, x1: number, y1: number) {
  across(c, x0, x1, (w, dx) => {
    paper(c, w, BANK + 10, dx);
    scatter(c, 0, w, 60, BANK - 150, dx, 29, 104);
  });
  const sx = 392;
  ell(c, sx, 166, 100);
  c.fillStyle = M.paper;
  c.fill();
  surya(c, sx, 166, 50, 0);
  for (let i = Math.floor(x0 / 176) - 1; i * 176 < x1 + 120; i++) {
    const x = i * 176 + 40;
    if (mod(i, 4) === 2) hutMotif(c, x, BANK, 0.52, mod(i, 8) === 2 ? 0 : 1);
    else treeMotif(c, x, BANK, 0.56 + mod(i, 3) * 0.05, mod(i, 3) as 0 | 1 | 2);
  }
  wash(c, x0, BANK, x1 - x0, 24, M.dhaanL);
  for (let i = Math.floor(x0 / 30); i * 30 < x1 + 30; i++) {
    poly(c, [
      [i * 30, BANK + 22],
      [i * 30 + 15, BANK + 5],
      [i * 30 + 30, BANK + 22],
    ]);
    inked(c, mod(i, 2) ? M.dhaan : M.haldi, 1.2);
  }
  across(c, x0, x1, (w, dx) => water(c, w, BANK + 24, y1, dx, 0));
  line(c, x0, BANK, x1, BANK, M.ink, 3);
  line(c, x0, BANK + 24, x1, BANK + 24, M.ink, 3);
  floating(s, x0, x1, y1, (x, y, k, id, pick) => {
    if (pick < 0.46) {
      lilyLeaf(c, x, y, k, mod(id, 2) ? 1 : 0);
      if (pick < 0.2) lotus(c, x + 8, y - 6, k * 0.95);
    } else if (pick >= 0.8) lotus(c, x, y, k);
  });
}

function pond(s: Stage, x0: number, x1: number, y1: number) {
  const { c, P, f } = s;
  const deep = P ? 1300 : 910;
  pieces(s, 'pond', x0, x1, 0, deep, (q, a, b) => pondStill(s, q, a, b, deep));
  floating(s, x0, x1, y1, (x, y, k, id, pick) => {
    if (pick >= 0.46 && pick < 0.8)
      fishMotif(
        c,
        x + Math.sin(f * 0.035 + id) * 14,
        y + Math.sin(f * 0.06 + id) * 2,
        k * 0.86,
        mod(id, 2) === 0,
        pick < 0.63 ? 0 : 1,
        Math.sin(f * 0.3 + id) * 0.22,
      );
  });

  const kx = P ? 330 : 610;
  const kw = P ? 748 : 806;
  const kh = P ? 560 : 640;
  const wade = (x: number, y: number, h: number, draw: () => void) => {
    draw();
    for (const [r, lw] of [
      [0.2, 3.4],
      [0.27, 2],
      [0.35, 1.4],
    ] as const) {
      c.beginPath();
      c.ellipse(x, y + 1, h * r, h * r * 0.24, 0, -0.35, Math.PI + 0.35);
      c.strokeStyle = isBare() ? M.ink : M.white;
      c.lineWidth = lw + 2;
      c.stroke();
      c.strokeStyle = M.ink;
      c.lineWidth = lw * 0.6;
      c.stroke();
    }
  };
  for (const [x, y, h, flip] of P
    ? ([
        [640, 520, 300, true],
        [70, 500, 280, false],
      ] as const)
    : ([
        [180, 560, 340, false],
        [985, 540, 330, true],
        [1560, 580, 340, true],
      ] as const))
    wade(x, y, h, () =>
      figure(c, x, y + h * 0.34, h, WADER, { near: [20, -44], far: [23, -48], flip }, () =>
        basket(c, 23, -43, 0.9),
      ),
    );
  if (f <= 190) s.mark?.('kavita', kx, kw - 200, f < climbFrom(s.P) ? 'subject' : 'background');
  const dip = Math.sin(f * 0.16);
  wade(kx, kw, kh, () =>
    figure(c, kx, kw + kh * 0.34, kh, KAVITA, { near: [23, -47 + dip], far: [31, -50 + dip] }, () =>
      basket(c, 28, -45 + dip, 1.08),
    ),
  );
}

/* ---------- the road, the weighbridge and the truck ---------- */
function booth(q: Ctx, x: number, y: number) {
  at(q, x, y, 1, 0, () => {
    q.beginPath();
    q.rect(-94, -210, 188, 210);
    contour(q, M.white, 8);
    q.beginPath();
    q.rect(-62, -178, 124, 92);
    contour(q, M.neelL, 6);
    q.fillStyle = tint(M.sindoor);
    q.fillRect(-90, -58, 180, 18);
    for (let i = 0; i < 5; i++)
      flower(q, -72 + i * 36, -22, 13, i % 2 ? M.neelL : M.sindoorL, M.haldi, 8, 1.3);
    poly(q, [
      [-118, -204],
      [-84, -286],
      [84, -286],
      [118, -204],
    ]);
    contour(q, M.haldi, 8);
    inside(q, () => {
      hatch(q, -120, -290, 240, 90, 13, M.ink, 1.4);
      hatch(q, -120, -290, 240, 90, 13, M.ink, 1.4, -1);
    });
  });
}

/** Where the display stands: clear of the cards on wide screens, inside the edge on phones. */
const postX = (P: boolean) => (P ? 935 : 1000);
const DISPLAY = ROAD - 452;
const BOOTH = 1330;
const ROAD_SKY = -1010;
function roadStill(c: Ctx, x0: number, x1: number, post: number) {
  const base = ROAD_TOP;
  c.save();
  c.translate(0, ROAD_SKY);
  across(c, x0, x1, (w, dx) => paper(c, w, base - ROAD_SKY + 20, dx));
  c.restore();
  across(c, x0, x1, (w, dx) => scatter(c, 0, w, ROAD_SKY, base - 330, dx, 43, 112));
  for (let i = Math.floor(x0 / 236) - 1; i * 236 < x1 + 160; i++) {
    const x = i * 236 + 60;
    if (Math.abs(x - post) < 200 || Math.abs(x - BOOTH) < 190) continue;
    treeMotif(c, x, base, 0.86 + mod(i, 3) * 0.06, mod(i + 1, 3) as 0 | 1 | 2);
    if (mod(i, 2)) parrot(c, x + 6, base - 340, 0.66, mod(i, 4) === 1);
  }
  for (let i = Math.floor(x0 / 62) - 1; i * 62 < x1 + 60; i++)
    paddyClump(c, i * 62, base + 2, 0.4, mod(i, 2), swing(i * 9, 2));
  booth(c, BOOTH, base + 14);
  wash(c, x0, base, x1 - x0, -BAND - base + 4, M.earthL);
  line(c, x0, base, x1, base, M.ink, 3.4);
  line(c, x0, base + 7, x1, base + 7, M.ink, 1.4);
  for (let i = Math.floor(x0 / 46) - 1; i * 46 < x1 + 46; i++) {
    ell(c, i * 46, -BAND - 14, 8, 5);
    inked(c, mod(i, 2) ? M.sindoorL : M.haldiL, 1.4);
  }
}

/** Weight on the platform in kilograms. A sample figure for the picture, not a published one. */
const LOT_KG = 1240;
/** What the display reads at frame `f`: it runs up as the wheels settle, overshoots, then holds. */
function weightAt(f: number) {
  const t = seg(f, WEIGH[0], WEIGH[1]);
  if (t >= 1) return LOT_KG;
  const over = Math.sin(t * Math.PI * 3.2) * 46 * (1 - t) * t * 2;
  return Math.max(0, Math.round((LOT_KG * ease(f, WEIGH[0], WEIGH[1] - 2) + over) / 5) * 5);
}

/** Electronic weight display on its post, with live red figures. */
function display(c: Ctx, x: number, y: number, f: number) {
  // Post down to the ground behind the platform.
  if (isBare()) line(c, x, y + 170, x, ROAD, M.ink, 12);
  else {
    const g = c.createLinearGradient(x - 11, 0, x + 11, 0);
    g.addColorStop(0, '#6F767E');
    g.addColorStop(0.3, '#E9ECEF');
    g.addColorStop(1, '#6A7078');
    c.fillStyle = g;
    c.fillRect(x - 11, y + 150, 22, ROAD - y - 150);
  }
  real(c, 'indicator', x, y);
  if (isBare()) return;
  const settled = f >= WEIGH[1];
  digits(
    c,
    String(weightAt(f)),
    x + 92,
    y - 55,
    54,
    settled ? '#FF5A36' : '#FF7A4A',
    'rgba(255,80,40,0.09)',
  );
  text(c, 'kg', x + 118, y - 14, 30, '#FF6A42', { weight: 700 });
  // Steady lamp.
  ell(c, x + 118, y - 44, 7);
  c.fillStyle = settled ? '#5CF08A' : 'rgba(92,240,138,0.16)';
  c.fill();
}

/** Sacks on the trolley: position from the hitch, and which cloth. The top ones leave first. */
const LOAD_SPOTS: [number, number, 0 | 1][] = [
  [-306, -176, 0],
  [-222, -176, 1],
  [-138, -176, 0],
  [-54, -176, 1],
  [-264, -230, 1],
  [-180, -230, 0],
  [-96, -230, 1],
];
const ORDER = [6, 5, 4, 3, 2, 1, 0];
/** Place of sack `n` on the truck, from the back of its bed. */
const stowed = (n: number): [number, number] =>
  n < 5 ? [392 - n * 82, -230] : [351 - (n - 5) * 82, -286];

/** Three people move the load: one on the trolley, one between, one in the truck. */
const GIVER = { dx: -196, y: ROAD - 84, h: 236 };
const MIDDLE = { x: 636, y: ROAD + 62, h: 292 };
const STOWER = { dx: 44, y: FAR - 92, h: 236 };
/** Frames one sack is on the way, and the gap between two sacks. */
const PASS = 10;
const GAP = 1.35;

/** Sack `n` of the load at frame `f`: on the trolley, passing from hand to hand, or on the truck. */
function sackAt(n: number, f: number) {
  const id = ORDER[n] as number;
  const [lx, ly, kind] = LOAD_SPOTS[id] as [number, number, 0 | 1];
  const from: Pt = [STOP + lx, ROAD - 6 + ly];
  const [tx, ty] = stowed(n);
  const to: Pt = [TRUCK + tx, FAR + ty];
  const t = seg(f, LOAD + n * GAP, LOAD + n * GAP + PASS);
  const hands: Pt[] = [
    from,
    [MIDDLE.x + 46, ROAD - 206],
    [TRUCK + STOWER.dx + 12, FAR - 296],
    // Set down beside the stower, then pushed along to its place.
    [TRUCK + STOWER.dx + 82, to[1]],
    to,
  ];
  if (t <= 0) return { x: from[0], y: from[1], kind, rot: 0, t };
  if (t >= 1) return { x: to[0], y: to[1], kind, rot: 0, t };
  // Even pace along the chain, with a small toss between each pair of hands.
  const lens = hands.slice(1).map((p, i) => {
    const q = hands[i] as Pt;
    return Math.hypot(p[0] - q[0], p[1] - q[1]);
  });
  let left = t * lens.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < lens.length - 1 && left > (lens[i] as number)) left -= lens[i++] as number;
  const u = clamp(left / (lens[i] as number));
  const p = hands[i] as Pt;
  const q = hands[i + 1] as Pt;
  return {
    x: lerp(p[0], q[0], u),
    y: lerp(p[1], q[1], u) - Math.sin(u * Math.PI) * (i < 2 ? 26 : 0),
    kind,
    rot: i < 3 ? Math.sin(u * Math.PI * 2) * 0.12 : 0,
    t,
  };
}

/** Dust that the leaving truck kicks up. */
function roadDust(c: Ctx, x: number, f: number) {
  if (isBare() || f < LEAVE + 1) return;
  for (let i = 0; i < 12; i++) {
    const age = mod(f * 0.09 + rnd(i, 91), 1);
    const r = 10 + age * 40;
    faded(c, (1 - age) * 0.4 * seg(f, LEAVE + 1, LEAVE + 5), () => {
      ell(
        c,
        x - 20 - age * 190 - rnd(i, 92) * 40,
        FAR - 10 - age * 34 - rnd(i, 93) * 14,
        r,
        r * 0.6,
      );
      c.fillStyle = '#D9B283';
      c.fill();
    });
  }
}

function road(s: Stage, x0: number, x1: number) {
  const { c, f, P } = s;
  const post = postX(P);
  pieces(s, 'road', x0, x1, ROAD_SKY, -BAND + 2, (q, a, b) => roadStill(q, a, b, post));

  display(c, post, DISPLAY, f);
  // The truck waits on the far lane, takes the load, and pulls out.
  const drive = truckX(f);
  const jolt = f > LEAVE ? Math.sin(f * 1.7) * 1.4 : 0;
  s.mark?.('truck', drive + 320, FAR - 150, 'background');
  const sacks = ORDER.map((_, n) => sackAt(n, f));
  shade(c, drive + 320, FAR - 2, 330, 0.34);
  roadDust(c, drive, f);
  const busy = f >= LOAD && f < LOAD + 6 * GAP + PASS;
  const work = busy ? Math.sin((f - LOAD) * 1.9) : 0;
  // The stower stands in the load bed, behind its painted side.
  figure(c, drive + STOWER.dx, STOWER.y + jolt, STOWER.h, STOWER_LOOK, {
    near: busy ? [17 + work * 4, -74 + work * 6] : [15, -48],
    far: busy ? [13 - work * 4, -77 - work * 5] : [-8, -46],
  });
  for (const k of sacks) if (k.t >= 1) sackMotif(c, k.x + drive - TRUCK, k.y + jolt, 0.86, k.kind);
  truckMotif(c, drive, FAR + jolt * 0.5, (drive - TRUCK) / 54, 0);

  // Platform scale, and the trolley rolling on to it.
  if (f >= WEIGH[0] && f <= 226) s.mark?.('readout', post, DISPLAY, 'subject');
  const sink = 3 * ease(f, WEIGH[0] - 2, WEIGH[0] + 3);
  shade(c, PLATE, ROAD + 36, 480, 0.4);
  real(c, 'scale', PLATE, ROAD + 30 + sink);
  const tx = trolleyX(f);
  s.mark?.('trolley', tx, ROAD - 120, 'background');
  figure(c, tx + GIVER.dx, GIVER.y + sink, GIVER.h, HAND, {
    near: busy ? [18 - work * 3, -56 + work * 7] : [16, -46],
    far: busy ? [22 - work * 3, -50 - work * 6] : [-6, -46],
  });
  for (const k of sacks) if (k.t <= 0) sackMotif(c, k.x - STOP + tx, k.y + sink, 0.86, k.kind);
  shade(c, tx - 180, ROAD - 2 + sink, 190, 0.4);
  shade(c, tx + 190, ROAD - 2 + sink, 170, 0.4);
  tractorTrolley(c, tx, ROAD - 6 + sink, (tx - START) / 78);

  // The printer pushes out the slip and the clerk hands it over.
  const out = ease(f, SLIP[0], SLIP[0] + 4);
  const give = ease(f, SLIP[1] - 5, SLIP[1]);
  const desk = P ? 1078 : 1476;
  shade(c, desk, ROAD + 24, 92, 0.4);
  table(c, desk, ROAD + 24);
  real(c, 'printer', desk, ROAD - 72, 0.78);
  const cx = desk + 132;
  const rx = desk - 128;
  // It rises from the printer, then travels across to the farmer.
  const paperAt: Pt = [lerp(desk, rx + 62, give), lerp(ROAD - 126 - 26 * out, ROAD - 142, give)];
  figure(c, cx, ROAD + 28, 268, CLERK, {
    near: reach(cx, ROAD + 28, 268, true, lerp(desk + 46, paperAt[0] + 20, out), paperAt[1] + 8),
    far: [18, -44],
    flip: true,
  });
  figure(c, rx, ROAD + 30, 268, RAMNATH, {
    near: reach(
      rx,
      ROAD + 30,
      268,
      false,
      lerp(rx + 32, paperAt[0] - 8, give),
      ROAD - 128 - give * 10,
    ),
    far: [16, -42],
  });
  if (out > 0) {
    c.save();
    if (give <= 0) {
      // Until it is taken, only the part above the slot shows.
      c.beginPath();
      c.rect(desk - 60, ROAD - 260, 120, 133);
      c.clip();
    }
    slip(c, paperAt[0], paperAt[1], 1.5, -0.1 * give);
    c.restore();
  }

  // The one in the middle takes each sack from the trolley and lifts it across to the truck.
  shade(c, MIDDLE.x, MIDDLE.y - 2, 60, 0.4);
  figure(c, MIDDLE.x, MIDDLE.y, MIDDLE.h, LOADER, {
    near: busy ? [16 + work * 7, -86 + work * 2] : [14, -46],
    far: busy ? [11 + work * 7, -88 - work * 2] : [-9, -46],
  });
  for (const k of sacks) if (k.t > 0 && k.t < 1) sackMotif(c, k.x, k.y, 0.86, k.kind, k.rot);
}

/** Plain wooden table for the printer. */
function table(c: Ctx, x: number, y: number) {
  for (const d of [-58, 48]) bar(c, x + d, y - 92, 11, 92, 'wood');
  bar(c, x - 74, y - 102, 148, 15, 'wood');
}

export function drawPanel(s: Stage) {
  const { f } = s;
  through(s, panelView(s, f), (q, x0, x1, y0, y1) => {
    pond(q, x0, x1, y1);
    if (y0 < 0) {
      road(q, x0, x1);
      across(q.c, x0, x1, (w, dx) => frieze(q.c, w, -BAND, BAND, dx));
    }
  });
}
