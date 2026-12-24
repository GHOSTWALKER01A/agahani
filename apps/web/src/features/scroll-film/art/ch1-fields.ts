/**
 * Chapter 1, frames 72-203: three painted fields. Each one is first an ink drawing on bare paper,
 * then its colours spread. From 187 the painting's upper register, the road, comes into view.
 */
import { type Ctx, type Pt, type Stage, at, ease, ell, lerp, mod, rnd, seg } from './lib';
import {
  M,
  arharMotif,
  hutMotif,
  isBare,
  leaf,
  paddyClump,
  painted,
  paper,
  parrot,
  peacock,
  scatter,
  sheafMotif,
  still,
  surya,
  swing,
  treeMotif,
  wash,
} from './mithila';
import { figure } from './figures';
import { bit, pile } from './grains';
import { shade } from './real';
import {
  EDGE,
  HELPER_SARI,
  LOADER,
  RAMNATH,
  SUNITA,
  foot,
  handful,
  rule,
  sickle,
  soopOfChana,
} from './scenery';
import { sunAt } from './sky';
import { drawPanel } from './panel';

/** Evenly spaced motifs along a baseline between two edges. */
function along(
  x0: number,
  x1: number,
  step: number,
  from: number,
  draw: (x: number, i: number) => void,
) {
  for (let i = Math.floor((x0 - from) / step) - 1; from + i * step < x1 + step; i++)
    draw(from + i * step, i);
}

function skyPlate(s: Stage, id: string, hz: number, seed: number, dx: number) {
  const { c, W, P } = s;
  still(
    c,
    `sky-${id}${W}`,
    -60,
    0,
    W + 120,
    hz + 20,
    (q) => {
      q.translate(-60, 0);
      paper(q, W + 120, hz + 20, 0);
      scatter(q, 0, W + 120, P ? 90 : 76, hz - 150, 0, seed, P ? 96 : 104);
    },
    dx,
  );
}

/* ---------- Bhagalpur: Ramnath in the paddy ---------- */
function bhagalpur(s: Stage) {
  const { c, W, P, f } = s;
  const t = f - 84;
  const hz = P ? 520 : 476;
  const lo = -EDGE;
  const hi = W + EDGE;
  skyPlate(s, 'paddy', hz, 5, t * 1.2);
  const p = sunAt(s);
  ell(c, p.x, p.y, p.r * 1.95);
  c.fillStyle = M.paper;
  c.fill();
  surya(c, p.x, p.y, p.r, f * 0.004);
  still(
    c,
    `trees${W}`,
    lo,
    hz - 330,
    W + EDGE * 2,
    340,
    (q) => {
      // The trees leave a gap for the sun.
      const free = (x: number) => Math.abs(x - p.x) > (P ? 118 : 150);
      along(lo, hi, P ? 178 : 214, P ? -60 : 0, (x, i) => {
        if (!free(x)) return;
        const kind = mod(i, 3) as 0 | 1 | 2;
        treeMotif(q, x, hz, (P ? 0.62 : 0.72) + (kind - 1) * 0.07, kind);
        if (mod(i, 2)) parrot(q, x + 30, hz - (P ? 240 : 276), 0.62, mod(i, 4) === 1);
      });
    },
    t * 2,
  );
  const rows: [number, number, string, number, number][] = P
    ? [
        [hz, 74, M.haldiP, 0.42, 3],
        [hz + 74, 88, M.dhaanP, 0.52, 4],
        [hz + 162, 140, M.haldiP, 0.66, 5.5],
      ]
    : [
        [hz, 78, M.haldiP, 0.48, 3],
        [hz + 78, 96, M.dhaanP, 0.62, 4],
        [hz + 174, 200, M.haldiP, 0.8, 5.5],
      ];
  rows.forEach(([y, h, col, k, v], j) => {
    still(
      c,
      `row${j}${W}`,
      lo,
      y - 110,
      W + EDGE * 2,
      h + 116,
      (q) => {
        wash(q, lo, y, W + EDGE * 2, h + 6, col);
        rule(q, lo, hi, y);
        along(lo, hi, 96 * k + 8, j * -31, (x, i) =>
          paddyClump(q, x, y + h * (j === 2 ? 0.62 : 0.96), k, mod(i + j, 2), swing(i * 9, j)),
        );
      },
      t * v + Math.sin(f * 0.1 + j * 1.4) * 1.6,
    );
    if (j === 1) {
      const fy = y + h + (P ? 10 : 14);
      const hh = P ? 226 : 290;
      figure(
        c,
        (P ? 610 : 790) - t * 4,
        fy,
        hh,
        HELPER_SARI,
        { near: [25, -44], far: [27, -58], lean: 0.16 },
        () => {
          handful(c, 27, -58);
          sickle(c, 25, -44);
        },
      );
      figure(
        c,
        (P ? 92 : 985) - t * 4,
        fy,
        hh,
        LOADER,
        { near: [25, -44], far: [26, -60], lean: 0.12, flip: !P },
        () => {
          handful(c, 26, -60);
          sickle(c, 25, -44);
        },
      );
    }
  });
  const feet = P ? 806 : 838;
  sheafMotif(c, (P ? 100 : 190) - t * 5.5, feet - 12, P ? 0.72 : 0.92);
  sheafMotif(c, (P ? 650 : 700) - t * 5.5, feet - 16, P ? 0.68 : 0.86);
  const rx = (P ? 368 : 420) - t * (P ? 3 : 5.5);
  const cut = Math.sin(f * 0.22);
  s.mark?.('ramnath', rx, feet - 250, 'subject');
  figure(
    c,
    rx,
    feet - 2,
    P ? 452 : 520,
    RAMNATH,
    { near: [25 + cut * 2.4, -45 + cut * 1.6], far: [26, -63], lean: 0.05 },
    () => {
      handful(c, 27, -63);
      sickle(c, 26 + cut * 2.4, -45 + cut * 1.6);
    },
  );
  const step = P ? 104 : 118;
  along(t * 8, t * 8 + W, step, 0, (wx, i) => {
    const x = wx - t * 8;
    // The front row opens around the farmer, so the figure stays whole.
    if (Math.abs(x - rx - 20) > (P ? 120 : 150))
      paddyClump(c, x, feet + 34, P ? 0.72 : 0.86, mod(i, 2), swing(f, i + 9, 0.03));
  });
  foot(s, 'paddy', t * 5.5, M.dhaan, M.dhaanL);
}

/* ---------- Garhwa: Sunita winnowing ---------- */
function garhwa(s: Stage) {
  const { c, W, P, f } = s;
  const t = f - 124;
  const hz = (P ? 536 : 520) + 14;
  const lo = -EDGE;
  const hi = W + EDGE;
  const base = P ? 812 : 846;
  skyPlate(s, 'floor', hz, 17, t * 1.2);
  still(
    c,
    `huts${W}`,
    lo,
    hz - 410,
    W + EDGE * 2,
    base - hz + 412,
    (q) => {
      along(lo, hi, P ? 420 : 560, P ? -40 : -250, (x, i) =>
        treeMotif(q, x, hz - 8, P ? 0.98 : 1.06, mod(i, 2) ? 2 : 0),
      );
      hutMotif(q, P ? 520 : 292, hz, P ? 0.82 : 1.02, 0);
      hutMotif(q, P ? 40 : 1130, hz, P ? 0.72 : 0.94, 1);
      wash(q, lo, hz, W + EDGE * 2, base - hz + 2, M.earthL);
      rule(q, lo, hi, hz);
      along(lo, hi, P ? 66 : 74, 0, (x, i) =>
        arharMotif(q, x, hz + 48, P ? 0.36 : 0.42, swing(i * 9, 1)),
      );
    },
    t * 2.4,
  );
  // Aripan: the rice-paste drawing on a swept floor.
  const cx = P ? 380 : 660;
  const cy = P ? 742 : 772;
  const ax = P ? 334 : 476;
  const ay = P ? 66 : 76;
  still(
    c,
    `aripan${W}`,
    cx - ax,
    cy - ay,
    ax * 2,
    ay * 2,
    (q) => {
      for (const [r, lw] of [
        [1, 4],
        [0.93, 1.6],
        [0.7, 2.6],
      ] as const) {
        ell(q, cx, cy, (ax - 5) * r, (ay - 4) * r);
        q.strokeStyle = isBare() ? M.ink : M.white;
        q.lineWidth = lw;
        q.stroke();
      }
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const px = cx + Math.cos(a) * ax * 0.81;
        const py = cy + Math.sin(a) * ay * 0.8;
        leaf(q, px, py, 24, 6, Math.atan2(Math.sin(a) * 0.3, Math.cos(a)), M.white, 1.2);
      }
    },
    t * 5,
  );
  peacock(c, (P ? 96 : 268) - t * 5, P ? 790 : 812, P ? 0.72 : 0.98, false);
  const feet = P ? 790 : 822;
  const hh = P ? 440 : 510;
  const sx = (P ? 316 : 590) - t * 5;
  s.mark?.('sunita', sx, feet - 250, 'subject');
  const lift = 0.5 + 0.5 * Math.sin(f * 0.28);
  heapMotif(c, sx + hh * 0.56, feet, hh / 510);
  const ty = -57 - lift * 5;
  const px = hh / 100;
  for (let i = 0; i < 30; i++) {
    const u = mod(rnd(i, 51) + f * 0.028, 1);
    const gx = sx + (39 + rnd(i, 52) * 16) * px;
    const gy = lerp(feet + (ty + 6) * px, feet - 16 * px, u);
    bit(c, 'chana-dal', gx + u * 5 * px, gy, 0.8 * (hh / 510), i + f * 0.06, i);
  }
  for (let i = 0; i < 16; i++) {
    const u = mod(rnd(i, 61) + f * 0.02, 1);
    const q: Pt = [sx + (50 + u * 46) * px, feet + (ty - 6 - rnd(i, 62) * 18 * u) * px];
    leaf(c, q[0], q[1], 13 * (1 - u * 0.5), 3.4, i + u * 2, M.haldiP, 1);
  }
  figure(c, sx, feet, hh, SUNITA, { near: [26, ty + 3], far: [30, ty], lean: 0.05 }, () =>
    soopOfChana(c, 40, ty, -0.08 - lift * 0.16, f),
  );
  sheafMotif(c, (P ? 660 : 1010) - t * 5, feet - 6, P ? 0.6 : 0.78);
  foot(s, 'floor', t * 5, M.sindoor, M.sindoorL);
}

/** Heap of cleaned chana. */
function heapMotif(c: Ctx, x: number, y: number, k: number) {
  at(c, x, y, k, 0, () => {
    shade(c, 0, 2, 158, 0.4);
    pile(c, 'chana-dal', 0, 0, 138, 13, 104, 1, 0.66);
  });
}

export function drawFields(s: Stage) {
  const { c, W, H, f } = s;
  c.fillStyle = M.paper;
  c.fillRect(0, 0, W, H);
  const sunP = sunAt(s);
  if (f < 106)
    painted(
      s,
      {
        ink: Math.min(ease(f, 58, 66), 1 - ease(f, 97, 103)),
        bloom: Math.min(seg(f, 64, 80), 1 - seg(f, 90, 99)),
        from: f < 90 ? [sunP.x, sunP.y] : [W * 0.4, H * 0.75],
      },
      bhagalpur,
    );
  if (f > 98 && f < 151)
    painted(
      s,
      {
        ink: Math.min(ease(f, 98, 104), 1 - ease(f, 142, 148)),
        bloom: Math.min(seg(f, 101, 113), 1 - seg(f, 135, 144)),
        from: [W * 0.4, H * 0.7],
      },
      garhwa,
    );
  if (f > 142)
    painted(
      s,
      { ink: ease(f, 143, 149), bloom: seg(f, 146, 158), from: [W * 0.4, H * 0.75] },
      drawPanel,
    );
}
