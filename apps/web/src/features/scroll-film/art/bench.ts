/** The lab bench: rack, tubes, analyst, and the spoon that brings the sample from the mill. */
import type { PublicProductSlug } from '@agahani/shared';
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
  rr,
  seg,
  smooth,
} from './lib';
import {
  M,
  bloomed,
  contour,
  dots,
  frieze,
  inked,
  inside,
  isBare,
  painted,
  paper,
  stamp,
  still,
  tint,
  wash,
} from './mithila';
import { figure } from './figures';
import { bit, column, heap, stream } from './grains';
import { bar, lit, real, shade, sheetTag } from './real';
import { ANALYST, foot } from './scenery';
import { text } from './pouch';

/** Rack order: the four published reports stand side by side in reading order, makhana last. */
export const RACK: PublicProductSlug[] = [
  'katarni-rice',
  'everyday-rice',
  'chana-dal',
  'sattu',
  'makhana',
  'tur-dal',
  'besan',
];
/** Rack places of the first and the last tube whose report is read. */
const FIRST = 1;
export const SAMPLE = 4;
const NAME: Record<PublicProductSlug, string> = {
  'everyday-rice': 'Rice',
  'katarni-rice': 'Aromatic rice',
  'chana-dal': 'Chana dal',
  'tur-dal': 'Arhar dal',
  besan: 'Besan',
  sattu: 'Sattu',
  makhana: 'Makhana',
};
export const TUBE = { w: 62, h: 300 };
export const FULL = 0.72;

/** Where tube `i` stands in the rack. */
export function slot(i: number, P: boolean) {
  return P ? { x: 114 + i * 82, y: 462, k: 0.88 } : { x: 160 + i * 125, y: 496, k: 1 };
}

/* ---------- glass ---------- */

function glass(c: Ctx, inset: number) {
  const { w, h } = TUBE;
  const x = w / 2 - inset;
  c.beginPath();
  c.moveTo(-x, -h / 2);
  c.lineTo(-x, h / 2 - w / 2);
  c.quadraticCurveTo(-x, h / 2 - inset, 0, h / 2 - inset);
  c.quadraticCurveTo(x, h / 2 - inset, x, h / 2 - w / 2);
  c.lineTo(x, -h / 2);
  c.closePath();
}

const BOX = { l: 48, r: 48, t: 200, b: 160 };

/** Back of the tube: a breath of colour, the far side of the rim, and the light it bends. */
function tubeBack(q: Ctx) {
  const { w, h } = TUBE;
  glass(q, 0);
  if (isBare()) {
    q.fillStyle = M.paper;
    q.fill();
    return;
  }
  const g = q.createLinearGradient(-w / 2, 0, w / 2, 0);
  for (const [p, a] of [
    [0, 0.62],
    [0.13, 0.3],
    [0.5, 0.16],
    [0.87, 0.34],
    [1, 0.66],
  ] as const)
    g.addColorStop(p, `rgba(206,222,230,${a})`);
  q.fillStyle = g;
  q.fill();
  ell(q, 0, -h / 2, w / 2 + 3, 7.5);
  q.fillStyle = 'rgba(214,228,235,0.5)';
  q.fill();
  q.strokeStyle = 'rgba(96,116,130,0.6)';
  q.lineWidth = 1.4;
  q.stroke();
}

/** Front of the tube: thick glass at the edges, two window reflections, and the rolled rim. */
function tubeFront(q: Ctx) {
  const { w, h } = TUBE;
  if (isBare()) {
    glass(q, 0);
    q.strokeStyle = M.ink;
    q.lineWidth = 2.4;
    q.stroke();
    ell(q, 0, -h / 2, w / 2 + 5, 8);
    q.stroke();
    return;
  }
  q.save();
  glass(q, 0);
  q.clip();
  // Round shading over whatever is inside.
  const g = q.createLinearGradient(-w / 2, 0, w / 2, 0);
  for (const [p, col] of [
    [0, 'rgba(34,46,58,0.58)'],
    [0.07, 'rgba(40,52,64,0.3)'],
    [0.2, 'rgba(255,255,255,0.1)'],
    [0.42, 'rgba(255,255,255,0)'],
    [0.72, 'rgba(30,40,50,0.1)'],
    [0.93, 'rgba(30,40,50,0.34)'],
    [1, 'rgba(24,34,46,0.62)'],
  ] as const)
    g.addColorStop(p, col);
  q.fillStyle = g;
  q.fillRect(-w / 2, -h / 2 - 8, w, h + 8);
  const streak = (x: number, top: number, bottom: number, sw: number, a: number) => {
    const v = q.createLinearGradient(0, top, 0, bottom);
    v.addColorStop(0, 'rgba(255,255,255,0)');
    v.addColorStop(0.08, `rgba(255,255,255,${a})`);
    v.addColorStop(0.8, `rgba(255,255,255,${a * 0.75})`);
    v.addColorStop(1, 'rgba(255,255,255,0)');
    q.fillStyle = v;
    rr(q, x, top, sw, bottom - top, sw / 2);
    q.fill();
  };
  streak(-w / 2 + 8, -h / 2 + 12, h / 2 - 26, 6.5, 0.9);
  streak(-w / 2 + 17, -h / 2 + 12, h / 2 - 40, 2, 0.5);
  streak(w / 2 - 11, -h / 2 + 20, h / 2 - 30, 3, 0.6);
  // Light gathers in the round foot.
  q.beginPath();
  q.ellipse(-4, h / 2 - 13, w * 0.27, 7, 0, Math.PI * 0.12, Math.PI * 0.95);
  q.strokeStyle = 'rgba(255,255,255,0.62)';
  q.lineWidth = 3;
  q.stroke();
  q.restore();
  glass(q, 0);
  q.strokeStyle = 'rgba(62,80,94,0.75)';
  q.lineWidth = 1.7;
  q.stroke();
  glass(q, 3.2);
  q.strokeStyle = 'rgba(255,255,255,0.42)';
  q.lineWidth = 1.1;
  q.stroke();
  // Rolled lip, open to the back.
  q.beginPath();
  q.ellipse(0, -h / 2, w / 2 + 4, 8, 0, -0.06, Math.PI + 0.06);
  q.strokeStyle = 'rgba(70,88,102,0.85)';
  q.lineWidth = 6;
  q.stroke();
  q.strokeStyle = 'rgba(232,241,246,0.96)';
  q.lineWidth = 3.6;
  q.stroke();
}

/** One glass tube, drawn round its centre. `level` is how full it is. */
export function tube(
  c: Ctx,
  slug: PublicProductSlug,
  level: number,
  o: { tag?: string; stopper?: boolean; spoiled?: number } = {},
) {
  const { w, h } = TUBE;
  stamp(c, 'tube-back', BOX, 0, 0, 1, tubeBack);
  if (level > 0.01) {
    const top = h / 2 - level * h;
    c.save();
    c.beginPath();
    c.rect(-w / 2, top - 8, w, h);
    c.clip();
    glass(c, 3);
    c.clip();
    // The surface of the grain is a shallow curve, so it does not end in a ruled line.
    c.beginPath();
    c.ellipse(0, top + 4, w / 2, 8, 0, Math.PI, 0);
    c.lineTo(w / 2, h / 2);
    c.lineTo(-w / 2, h / 2);
    c.closePath();
    c.clip();
    column(c, slug, -w / 2, h / 2 - h * FULL - 6, w, h * FULL + 6, slug === 'makhana' ? 0.72 : 0.7);
    if (!isBare()) {
      const g = c.createLinearGradient(0, top - 6, 0, top + 16);
      g.addColorStop(0, 'rgba(255,250,236,0.34)');
      g.addColorStop(1, 'rgba(255,250,236,0)');
      c.fillStyle = g;
      c.fillRect(-w / 2, top - 6, w, 22);
      if (o.spoiled) {
        c.globalAlpha *= 0.5 * o.spoiled;
        c.fillStyle = '#A8321F';
        c.fillRect(-w / 2, top - 8, w, h);
      }
    }
    c.restore();
  }
  if (o.stopper) real(c, 'cork', 0, -h / 2 - 8, 1.02);
  stamp(c, 'tube-front', BOX, 0, 0, 1, tubeFront);
  const tag = o.tag ?? M.white;
  // The name runs up the tube, so it stays large enough to read on a phone.
  stamp(c, `tag-${slug}-${tag}`, BOX, 0, 0, 1, (q) => label(q, NAME[slug], tag));
}

/** Printed paper label that wraps round the glass. */
function label(q: Ctx, name: string, tag: string) {
  const plain = tag === M.white;
  rr(q, -22, -128, 44, 152, 3);
  q.fillStyle = isBare() ? M.paper : plain ? '#FBFAF5' : tag;
  q.fill();
  q.strokeStyle = isBare() ? M.ink : 'rgba(40,46,60,0.35)';
  q.lineWidth = isBare() ? 1.8 : 1;
  q.stroke();
  const pen = plain || isBare() ? M.ink : M.white;
  for (const x of [-17, 17]) line(q, x, -122, x, 18, pen, 0.8);
  at(q, 1, -52, 1, -Math.PI / 2, () => text(q, name, 0, 0, name.length > 9 ? 21 : 26, pen));
  if (isBare()) return;
  const g = q.createLinearGradient(-22, 0, 22, 0);
  g.addColorStop(0, 'rgba(24,30,44,0.32)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.6, 'rgba(24,30,44,0)');
  g.addColorStop(1, 'rgba(24,30,44,0.28)');
  q.fillStyle = g;
  q.fillRect(-22, -128, 44, 152);
}

/** Gloved hand reaching down to pinch the point (x, y). */
export function glove(c: Ctx, x: number, y: number, k: number) {
  stamp(c, 'glove', { l: 76, r: 82, t: 560, b: 40 }, x, y, k, (q) => {
    rr(q, -44, -556, 96, 392, 18);
    contour(q, M.white, 7, M.neelL);
    inside(q, () => {
      for (let i = 0; i < 9; i++) line(q, -30 + i * 9, -556, -30 + i * 9, -196, M.ink, 0.8);
      q.fillStyle = tint(M.neel);
      q.fillRect(-60, -206, 130, 22);
      dots(q, -40, -195, 90, 2, 14, 3, tint(M.haldiL));
    });
    q.beginPath();
    q.moveTo(-42, -170);
    q.quadraticCurveTo(-66, -78, -50, 12);
    q.quadraticCurveTo(-37, 27, -24, 10);
    q.lineTo(-20, -62);
    q.lineTo(20, -62);
    q.lineTo(26, 16);
    q.quadraticCurveTo(40, 31, 53, 14);
    q.quadraticCurveTo(70, -80, 50, -170);
    q.closePath();
    contour(q, M.neelL, 7, M.white);
    for (const v of [-14, 4, 22]) line(q, v, -150, v + (v < 4 ? -3 : 3), -92, M.ink, 1.6);
  });
}

/* ---------- the room ---------- */

const JARS = ['jar-flask', 'jar-bottle', 'jar-round', 'jar-cylinder'] as const;

/** Glass dish of grain, seen from above. */
function dish(c: Ctx, slug: PublicProductSlug, x: number, y: number, r: number) {
  if (isBare()) {
    ell(c, x, y, r);
    inked(c, M.paper, 2);
    heap(c, slug, x, y, r * 0.78);
    return;
  }
  const s = c.createRadialGradient(x + 3, y + 5, r * 0.8, x + 3, y + 5, r * 1.16);
  s.addColorStop(0, 'rgba(20,30,48,0.42)');
  s.addColorStop(1, 'rgba(20,30,48,0)');
  ell(c, x + 3, y + 5, r * 1.16);
  c.fillStyle = s;
  c.fill();
  ell(c, x, y, r);
  c.fillStyle = 'rgba(236,244,247,0.92)';
  c.fill();
  heap(c, slug, x, y, r * 0.8);
  for (const [k, col, lw] of [
    [1, 'rgba(92,112,128,0.8)', 1.6],
    [0.955, 'rgba(255,255,255,0.95)', 2.4],
    [0.9, 'rgba(110,130,146,0.5)', 1.2],
  ] as const) {
    ell(c, x, y, r * k);
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.stroke();
  }
  c.beginPath();
  c.arc(x, y, r * 0.95, Math.PI * 1.08, Math.PI * 1.42);
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 3.4;
  c.stroke();
}

function room(s: Stage, c: Ctx) {
  const { W, H, P } = s;
  const top = P ? 86 : 70;
  const bench = P ? 640 : 700;
  const floor = P ? 812 : 846;
  paper(c, W, H, 0);
  wash(c, 0, 0, W, bench, '#FBF2DA');
  frieze(c, W, top, 34, 0);
  // Shelf of glassware.
  const shelf = P ? 262 : 250;
  for (let i = 0, x = P ? 96 : 92; x < (P ? 660 : 1010); x += P ? 88 : 104, i++) {
    shade(c, x, shelf - 1, 44, 0.3);
    real(c, JARS[i % 4] as (typeof JARS)[number], x, shelf + 1, P ? 0.92 : 0.96);
  }
  bar(c, P ? 40 : 30, shelf, P ? 640 : 1010, 17, 'wood');
  if (!isBare()) {
    const g = c.createLinearGradient(0, shelf + 17, 0, shelf + 40);
    g.addColorStop(0, 'rgba(60,36,14,0.3)');
    g.addColorStop(1, 'rgba(60,36,14,0)');
    c.fillStyle = g;
    c.fillRect(P ? 40 : 30, shelf + 17, P ? 640 : 1010, 23);
  }
  if (!P) {
    const held: Pt = [31, -87];
    figure(c, 1300, 770, 620, ANALYST, { near: [22, -58], far: held, flip: true }, () => {
      at(c, held[0] + 3, held[1] - 3, 0.1, 0.25, () => tube(c, 'everyday-rice', FULL));
    });
    shade(c, 1128, bench - 2, 100);
    real(c, 'microscope', 1126, bench + 4, 1.02);
    shade(c, 1486, bench - 2, 112);
    real(c, 'analyser', 1486, bench + 6, 1.08);
  }
  // White worktop with a steel edge, and a drawer front with the samples in glass dishes.
  if (isBare()) {
    c.fillStyle = M.paper;
    c.fillRect(0, bench, W, floor - bench);
  } else {
    const g = c.createLinearGradient(0, bench, 0, floor);
    g.addColorStop(0, '#8FA3B4');
    g.addColorStop(0.2, '#B4C4D0');
    g.addColorStop(1, '#93A7B8');
    c.fillStyle = g;
    c.fillRect(0, bench, W, floor - bench);
  }
  bar(c, -20, bench, W + 40, 20);
  const r = P ? 48 : 46;
  for (let i = 0, x = P ? 72 : 74; x < W + r; x += P ? 115 : 121, i++)
    dish(c, RACK[i % 7] as PublicProductSlug, x, (bench + 20 + floor) / 2, r);
}

/** Steel tube rack. The back half is drawn before the tubes, the front rails after them. */
function rack(s: Stage, half: 'back' | 'front') {
  const { c, P } = s;
  const a = slot(0, P);
  const b = slot(6, P);
  const pad = P ? 50 : 66;
  const x = a.x - pad;
  const w = b.x - a.x + pad * 2;
  const bottom = a.y + (TUBE.h / 2) * a.k;
  const bench = P ? 640 : 700;
  // The upper shelf holds the tubes just under their rims, clear of the names.
  const up = (TUBE.h - 7) * a.k;
  stamp(
    c,
    `rack-${half}${P ? 'p' : 'l'}`,
    { l: 12, r: w + 12, t: 400, b: 70 },
    x,
    bottom,
    1,
    (q) => {
      if (half === 'back') {
        shade(q, w / 2, bench - bottom, w / 2 + 10, 0.4);
        for (const ex of [2, w - 18]) bar(q, ex, -up - 22, 16, bench - bottom + up + 22);
        bar(q, 0, -up - 12, w, 9);
        // Holes in the upper shelf.
        if (!isBare())
          for (let i = 0; i < 7; i++) {
            ell(q, slot(i, P).x - x, -up - 2, (TUBE.w / 2 + 5) * a.k, 6);
            q.fillStyle = 'rgba(38,44,54,0.55)';
            q.fill();
          }
        return;
      }
      bar(q, 0, -up, w, 13);
      bar(q, -6, -3, w + 12, 26);
      if (isBare()) return;
      for (const ex of [10, w - 10])
        for (const y of [-up + 6.5, 10]) {
          ell(q, ex, y, 3.6);
          q.fillStyle = '#6C737B';
          q.fill();
          ell(q, ex - 1, y - 1, 1.4);
          q.fillStyle = '#F2F4F6';
          q.fill();
        }
    },
  );
}

/** Rack place of the tube whose report is being read; -1 when none. */
const reading = (f: number) => (f >= 441 && f <= 480 ? FIRST + Math.floor((f - 441) / 10) : -1);

function benchPicture(s: Stage) {
  const { c, f, P, W, H } = s;
  still(c, `lab${W}${sheetTag()}`, 0, 0, W, H, (q) => room(s, q));
  if (f >= 440 && f <= 484) {
    for (let i = 0; i < 4; i++) {
      const from = 441 + i * 10;
      const t = ease(f, from - 1, from + 2) * (1 - ease(f, from + 9, from + 12));
      const p = slot(FIRST + i, P);
      lit(c, p.x, p.y - 8, (P ? 84 : 122) * p.k, 236 * p.k, t, '255,214,92');
    }
  }
  if (f > 480 && f <= 500) {
    // The failed batch glows red; the re-tested one glows green.
    const p = slot(SAMPLE, P);
    const wide = (P ? 84 : 122) * p.k;
    const red = ease(f, 480, 484) * (1 - ease(f, 486, 492));
    lit(c, p.x, p.y - 8, wide, 236 * p.k, red, '226,74,48');
    lit(c, p.x, p.y - 8, wide, 236 * p.k, ease(f, 495, 499), '96,186,104');
  }
  rack(s, 'back');
  RACK.forEach((slug, i) => {
    if (i === SAMPLE) return;
    if (f >= 501 && THREE.includes(slug)) return;
    const p = slot(i, P);
    // A tube takes its colour when its report is read; the rest wait as ink drawings.
    const from = i < FIRST || i > SAMPLE ? 484 + i : 440 + (i - FIRST) * 10;
    const col = ease(f, from, from + (from < 484 ? 4 : 8));
    const lift = reading(f) === i ? 1 : 0;
    at(c, p.x, p.y, p.k * (1 + 0.03 * lift), 0, () =>
      bloomed(c, col, () => tube(c, slug, FULL, { stopper: true })),
    );
  });
  rack(s, 'front');
  foot(s, 'lab', 0, M.dhaan, M.dhaanL);
}

/** Where the sample tube waits for the spoon before it joins the rack. */
const waiting = (P: boolean) => {
  const p = slot(SAMPLE, P);
  return { x: p.x, y: P ? 602 : 640, k: p.k };
};

/** The lab as an ink drawing from 413, in colour by 437, with the sample tube filling up. */
export function labScene(s: Stage) {
  const { c, f, P } = s;
  const p = slot(SAMPLE, P);
  painted(s, { ink: ease(f, 413, 421), bloom: seg(f, 422, 437), from: [p.x, p.y] }, benchPicture);
  if (f < 415 || f >= 481) return;
  const w = waiting(P);
  const up = glide(f, 430, 442, 0.12);
  const y = lerp(w.y, p.y, up);
  faded(c, ease(f, 415, 421), () => {
    if (f >= 428 && f <= 446)
      faded(c, ease(f, 428, 431) * (1 - ease(f, 442, 446)), () =>
        glove(c, w.x, y - (TUBE.h / 2 + 26) * p.k, 0.86 * p.k),
      );
    at(c, p.x, y, p.k * (reading(f) === SAMPLE ? 1.03 : 1), 0, () =>
      tube(c, 'makhana', FULL * ease(f, 426, 433), { stopper: f > 440 }),
    );
  });
  s.mark?.('makhana-tube', p.x, y, 'subject');
}

/* ---------- spoon ---------- */

function spoon(c: Ctx, x: number, y: number, rot: number, k: number, load: number) {
  at(c, x, y, k, rot, () => {
    real(c, 'spoon', 0, 0);
    const n = Math.round(13 * clamp(load));
    for (let i = 0; i < n; i++) {
      const row = i < 5 ? 0 : i < 10 ? 1 : 2;
      const u = row === 2 ? (i - 11) / 2.6 : ((i % 5) - 2) / 4;
      bit(c, 'makhana', u * [104, 84, 58][row]! + row * 3, 1 - row * 13, 1.12, i * 1.3, i);
    }
  });
}

/** The spoon takes makhana from the katori at `from` and tips it into the waiting tube. */
export function spoonPass(s: Stage, from: { x: number; y: number }) {
  const { c, f, P } = s;
  if (f < 402 || f > 438) return;
  const w = waiting(P);
  const k = P ? 0.8 : 1.05;
  const mouth = w.y - (TUBE.h / 2) * w.k;
  const goal = { x: w.x + 66 * k, y: mouth - 34 };
  const dip = smooth(seg(f, 402, 409));
  const lift = glide(f, 410, 429, 0.1);
  const tip = ease(f, 424, 430);
  const x = lerp(from.x + (P ? 40 : 50) * (1 - dip), goal.x, lift);
  const y = lerp(from.y - (P ? 42 : 54) * (1 - dip), goal.y, lift);
  if (f >= 424 && f <= 434)
    stream(c, 'makhana', w.x + 4, mouth - 30, w.y + 40 * w.k, 16, f, {
      n: Math.round(6 * ease(f, 424, 427) * (1 - ease(f, 430, 434))),
      scale: 0.7,
      speed: 12,
    });
  faded(c, ease(f, 402, 405) * (1 - ease(f, 432, 437)), () =>
    spoon(c, x, y, -0.4 * tip, k, ease(f, 407, 411) * (1 - ease(f, 425, 431))),
  );
  s.mark?.('spoon', x, y, 'subject');
}

/* ---------- the three ordered samples ---------- */

export const THREE: PublicProductSlug[] = ['katarni-rice', 'makhana', 'tur-dal'];
const TIP = 1.92;
/** Lifted out of the rack from 501, spread out by 523, tipped over by 546. */
export function tubePose(n: number, f: number, P: boolean) {
  const from = slot(RACK.indexOf(THREE[n] as PublicProductSlug), P);
  const goal = P
    ? { x: [96, 264, 432][n] as number, y: 400, k: 0.72 }
    : { x: [455, 755, 1055][n] as number, y: 430, k: 1.1 };
  const t = glide(f, 500.5, 523, 0.03);
  return {
    x: lerp(from.x, goal.x, t),
    y: lerp(from.y, goal.y, t),
    k: lerp(from.k, goal.k, t),
    tilt: TIP * glide(f, 522.5, 546, 0.06),
  };
}
/** Middle of a tube's open end. */
export function tubeMouth(p: { x: number; y: number; k: number; tilt: number }) {
  const half = (TUBE.h / 2) * p.k;
  return { x: p.x + Math.sin(p.tilt) * half, y: p.y - Math.cos(p.tilt) * half };
}
/** Where each stream lands, so every pouch opens straight below its tube. */
export const landing = (n: number, P: boolean) => tubeMouth(tubePose(n, 545, P)).x;
