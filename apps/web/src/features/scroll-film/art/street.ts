/** The last stretch in one long painting: Kadma market, the lane, and a painted house front. */
import { type Ctx, type Stage, at, ell, line, poly, rnd, rr } from './lib';
import {
  M,
  contour,
  fishMotif,
  flower,
  hatch,
  inked,
  inside,
  leaf,
  lotus,
  paper,
  parrot,
  peacock,
  scatter,
  stamp,
  surya,
  tint,
  treeMotif,
  wash,
} from './mithila';
import { figure } from './figures';
import { RIDER_SEATED, reach, wheel } from './scenery';
import { text } from './pouch';

/** Ground line, how far the view travels, and where the door stands in the painting. */
export function lane(P: boolean) {
  return P
    ? { ground: 752, travel: 440, door: 870, k: 0.84, floor: 812 }
    : { ground: 786, travel: 560, door: 1570, k: 1, floor: 846 };
}
export const laneWidth = (s: Pick<Stage, 'W' | 'P'>) => s.W + lane(s.P).travel + 90;

/* ---------- market ---------- */

/** Flat shop front with a painted sign band, awning and shutters. */
function shopFront(c: Ctx, x: number, y: number, w: number, h: number, kind: number) {
  const wall = [M.neel, M.haldiL, M.sindoorL, M.dhaanP][kind % 4] as string;
  const trim = [M.haldi, M.sindoor, M.neel, M.sindoor][kind % 4] as string;
  at(c, x, y, 1, 0, () => {
    c.beginPath();
    c.rect(0, -h, w, h);
    contour(c, wall, 8, M.haldiP);
    // Upper floor windows with fish or flowers between them.
    for (const wx of [w * 0.2, w * 0.8]) {
      c.beginPath();
      c.moveTo(wx - 28, -h + 104);
      c.lineTo(wx - 28, -h + 54);
      c.quadraticCurveTo(wx, -h + 20, wx + 28, -h + 54);
      c.lineTo(wx + 28, -h + 104);
      c.closePath();
      contour(c, M.white, 5, trim);
      for (const v of [-13, 0, 13]) line(c, wx + v, -h + 44, wx + v, -h + 102, M.ink, 1.8);
    }
    if (kind % 2) flower(c, w / 2, -h + 72, 30, M.white, trim, 12, 1.6);
    else fishMotif(c, w / 2, -h + 74, 0.62, kind > 1, kind > 1 ? 1 : 0, 0);
    for (let i = 0; i < Math.floor(w / 22); i++) {
      poly(c, [
        [6 + i * 22, -h + 5],
        [17 + i * 22, -h - 17],
        [28 + i * 22, -h + 5],
      ]);
      inked(c, i % 2 ? trim : M.white, 1.5);
    }
    // Open shop: shelves of jars.
    const shop = -h + 186;
    c.beginPath();
    c.rect(18, shop, w - 36, -shop);
    contour(c, M.earthL, 6);
    for (let r = 0; r < 2; r++) {
      const sy = shop + 74 + r * 58;
      line(c, 22, sy, w - 22, sy, M.ink, 5);
      for (let i = 0; i < Math.floor((w - 60) / 34); i++) {
        rr(c, 30 + i * 34, sy - 38, 25, 35, 5);
        inked(c, [M.white, trim, M.haldiL, M.dhaanL][(i + r) % 4] as string, 1.8);
      }
    }
    c.beginPath();
    c.rect(18, -46, w - 36, 46);
    contour(c, trim, 5, M.haldiP);
    for (let i = 0; i < Math.floor((w - 50) / 30); i++)
      flower(c, 42 + i * 30, -23, 11, M.haldiL, M.white, 8, 1.1);
    // Awning.
    const n = Math.round((w + 20) / 34);
    for (let i = 0; i < n; i++) {
      const ax = -10 + ((w + 20) * i) / n;
      const aw = (w + 20) / n;
      c.beginPath();
      c.moveTo(ax, shop - 34);
      c.lineTo(ax + aw, shop - 34);
      c.lineTo(ax + aw, shop + 4);
      c.arc(ax + aw / 2, shop + 4, aw / 2, 0, Math.PI);
      c.closePath();
      inked(c, i % 2 ? M.white : trim, 2);
    }
  });
}

/** Dalma hills, one behind another, each with its own pattern. */
function hills(c: Ctx, W: number, y: number, size: number) {
  const row = [M.neelL, M.dhaanP, M.sindoorL] as const;
  for (let j = 0; j < 3; j++)
    for (let i = -1; i * size * 1.1 < W + size; i++) {
      const x = i * size * 1.1 + j * size * 0.42;
      const r = size * (0.74 - j * 0.12);
      c.beginPath();
      c.moveTo(x - r, y);
      c.quadraticCurveTo(x - r * 0.52, y - r * 0.98, x, y - r * (0.94 + rnd(i + 3, j) * 0.14));
      c.quadraticCurveTo(x + r * 0.56, y - r * 0.92, x + r, y);
      c.closePath();
      contour(c, row[j] as string, 6);
      inside(c, () => {
        for (let q = 1; q < 5; q++) {
          c.beginPath();
          c.arc(x, y + r * 0.1, r * (0.24 * q), Math.PI, Math.PI * 2);
          c.strokeStyle = M.ink;
          c.lineWidth = 1.1;
          c.stroke();
        }
      });
    }
}

/* ---------- house ---------- */

/** Painted house wall. The threshold's middle is (0, 0); it covers `left` to `right`. */
function houseWall(c: Ctx, left: number, right: number, P: boolean) {
  const w = right - left;
  c.beginPath();
  c.rect(left, -640, w, 640);
  contour(c, '#FBF1D6', 9, M.sindoorL);
  inside(c, () => {
    c.save();
    c.translate(left, 0);
    scatter(c, 0, w, -560, -150, 0, 113, 118);
    c.restore();
    // Ochre dado with a running border.
    wash(c, left, -112, w, 112, M.sindoorL);
    line(c, left, -112, right, -112, M.ink, 3);
    line(c, left, -104, right, -104, M.ink, 1.4);
    for (let x = left; x < right; x += 28) {
      poly(c, [
        [x, -104],
        [x + 14, -80],
        [x + 28, -104],
      ]);
      inked(c, ((x - left) / 28) % 2 ? M.haldi : M.sindoor, 1.4);
    }
    for (let x = left + 40; x < right; x += 88) {
      if (Math.abs(x) < 200) continue;
      lotus(c, x, -18, 0.78);
    }
  });
  // Tiled eave.
  c.beginPath();
  c.rect(left - 20, -700, w + 40, 66);
  contour(c, M.sindoor, 7, M.haldiL);
  inside(c, () => {
    for (let r = 0; r < 3; r++)
      for (let x = left - 30 + (r % 2) * 15; x < right + 30; x += 30) {
        c.beginPath();
        c.arc(x + 15, -700 + r * 22, 15, 0, Math.PI);
        inked(c, r % 2 ? M.sindoorL : M.haldiL, 1.4);
      }
  });
  // Paintings on both sides of the door, as on a Mithila home.
  for (const d of [-1, 1]) {
    peacock(c, d * (P ? 236 : 258), -118, P ? 0.6 : 0.74, d > 0);
    parrot(c, d * 212, -520, 0.86, d > 0);
  }
  if (!P)
    for (const d of [-1, 1]) {
      const wx = d * 452;
      c.beginPath();
      c.moveTo(wx - 78, -210);
      c.lineTo(wx - 78, -392);
      c.quadraticCurveTo(wx, -476, wx + 78, -392);
      c.lineTo(wx + 78, -210);
      c.closePath();
      contour(c, M.neelL, 10, M.haldiL);
      inside(c, () => {
        for (let v = -52; v <= 52; v += 26) line(c, wx + v, -470, wx + v, -210, M.ink, 4);
        line(c, wx - 80, -304, wx + 80, -304, M.ink, 4);
        flower(c, wx, -304, 27, M.haldi, M.sindoor, 10, 1.8);
      });
      for (let i = -2; i <= 2; i++) leaf(c, wx + i * 34, -200, 26, 9, 1.57, M.dhaanL, 1.5);
    }
  // Crown over the door: a lotus between two fish.
  c.beginPath();
  c.moveTo(-186, -500);
  c.quadraticCurveTo(0, -650, 186, -500);
  c.closePath();
  contour(c, M.haldiP, 8, M.sindoorL);
  lotus(c, 0, -516, 1.05);
  fishMotif(c, -92, -526, 0.5, false, 0, 0);
  fishMotif(c, 92, -526, 0.5, true, 1, 0);
  // Door frame, with the lit room behind it.
  c.beginPath();
  c.rect(-164, -494, 328, 494);
  contour(c, M.earth, 9, M.haldiL);
  for (const d of [-1, 1])
    for (let i = 0; i < 9; i++) flower(c, d * 147, -462 + i * 54, 11, M.haldiL, M.sindoor, 8, 1.2);
  c.beginPath();
  c.rect(-132, -462, 264, 462);
  inked(c, M.haldiP, 3);
}

/** Everything in the lane that does not move, painted once. */
export function lanePicture(s: Stage, c: Ctx) {
  const { P, H } = s;
  const g = lane(P);
  const W = laneWidth(s);
  paper(c, W, H, 0);
  wash(c, 0, 0, W, g.ground, '#F8DDA0');
  scatter(c, 0, W, P ? 96 : 78, g.ground - (P ? 420 : 470), 0, 131, 128);
  surya(c, P ? 330 : 500, P ? 200 : 190, P ? 46 : 54, 0.2);
  hills(c, W, g.ground - (P ? 200 : 210), P ? 260 : 330);
  if (P) {
    shopFront(c, -70, g.ground, 250, 372, 1);
    treeMotif(c, 232, g.ground, 0.8, 0);
    shopFront(c, 292, g.ground, 226, 344, 2);
  } else {
    shopFront(c, -70, g.ground, 310, 424, 1);
    treeMotif(c, 316, g.ground, 0.98, 0);
    shopFront(c, 382, g.ground, 280, 392, 2);
    shopFront(c, 690, g.ground, 264, 432, 3);
  }
  at(c, g.door, g.ground, g.k, 0, () => {
    const left = (P ? 560 : 990) - g.door;
    houseWall(c, left / g.k, (W + 40 - g.door) / g.k, P);
  });
  // Lane.
  wash(c, 0, g.ground, W, g.floor - g.ground + 4, M.earthL);
  line(c, 0, g.ground, W, g.ground, M.ink, 4);
  for (let x = 20; x < W; x += 74) {
    if (Math.abs(x - g.door) < 180) continue;
    leaf(c, x, g.ground + 34, 34, 7, 0, M.earthD, 1.4);
  }
  aripan(c, g.door, g.ground + 30, g.k);
}

/** Mithila floor painting at the threshold, in rice-paste white. */
function aripan(c: Ctx, x: number, y: number, k: number) {
  at(c, x, y, k, 0, () => {
    c.scale(1, 0.2);
    for (const [r, col] of [
      [168, M.white],
      [128, M.sindoorL],
      [92, M.white],
    ] as const) {
      ell(c, 0, 0, r);
      inked(c, col, 4);
    }
    flower(c, 0, 0, 82, M.haldiL, M.sindoor, 12, 4);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ell(c, Math.cos(a) * 148, Math.sin(a) * 148, 9);
      inked(c, i % 2 ? M.sindoor : M.haldi, 3);
    }
  });
}

/** Double door with toran and bell. `open` goes from 0 to 1. */
export function doorLeaves(c: Ctx, open: number) {
  const swing = Math.max(0.12, Math.cos(open * 1.45));
  for (const d of [-1, 1] as const) {
    c.save();
    c.translate(d * 132, 0);
    c.scale(-d * swing, 1);
    stamp(c, 'door-leaf', { l: 6, r: 140, t: 468, b: 6 }, 0, 0, 1, (q) => {
      q.beginPath();
      q.rect(0, -462, 132, 462);
      contour(q, M.sindoor, 7, M.haldiL);
      for (const [y, h] of [
        [-438, 176],
        [-240, 100],
        [-122, 98],
      ] as const) {
        rr(q, 18, y, 96, h, 8);
        contour(q, M.haldiP, 5, M.sindoorL);
        if (h > 150) {
          lotus(q, 66, y + 78, 0.86);
          for (const v of [-1, 1]) leaf(q, 66, y + 104, 36, 9, 1.57 + v * 0.7, M.dhaanL, 1.5);
          leaf(q, 66, y + 104, 46, 9, 1.57, M.dhaan, 1.5);
        } else flower(q, 66, y + h / 2, 38, y < -200 ? M.neelL : M.haldi, M.sindoor, 12, 1.7);
      }
      ell(q, 120, -232, 8);
      inked(q, M.haldi, 2.2);
    });
    c.restore();
  }
  stamp(c, 'toran', { l: 200, r: 200, t: 520, b: -400 }, 0, 0, 1, (q) => {
    for (let i = 0; i <= 14; i++) {
      const tx = -172 + i * 24.6;
      const ty = -494 + Math.sin((i / 14) * Math.PI) * 20;
      leaf(q, tx, ty, 58, 12, Math.PI / 2, i % 2 ? M.dhaan : M.dhaanL, 1.8);
      flower(q, tx + 12, ty + 4, 13, i % 2 ? M.haldi : M.sindoorL, M.haldiL, 9, 1.3);
    }
  });
}

/** Doorbell on the wall beside the frame, at the height the ringing hand reaches. */
export const BELL = { x: -196, y: -226 };
export function bell(c: Ctx, ring: number) {
  stamp(c, 'bell', { l: 24, r: 24, t: 24, b: 24 }, BELL.x, BELL.y, 1, (q) => {
    flower(q, 0, 0, 21, M.haldiL, M.sindoor, 10, 1.7);
  });
  if (ring <= 0) return;
  for (let i = 1; i <= 3; i++) {
    c.beginPath();
    c.arc(BELL.x, BELL.y, 20 + i * 13, -2.3, -0.85);
    c.globalAlpha *= ring;
    c.strokeStyle = M.ink;
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = tint(M.haldi);
    c.lineWidth = 3;
    c.stroke();
    c.globalAlpha /= ring;
  }
}

/* ---------- bag and scooter ---------- */

/** Cloth bag standing on (x, y). The back half goes behind the packs, the front half over them. */
export function clothBag(c: Ctx, x: number, y: number, h: number, half: 'back' | 'front') {
  stamp(c, `bag-${half}`, { l: 130, r: 130, t: 320, b: 14 }, x, y, h / 200, (q) => {
    if (half === 'back') {
      q.beginPath();
      q.moveTo(-42, -192);
      q.bezierCurveTo(-46, -306, 46, -306, 42, -192);
      q.strokeStyle = M.ink;
      q.lineWidth = 16;
      q.stroke();
      q.strokeStyle = tint(M.haldiL);
      q.lineWidth = 10;
      q.stroke();
      ell(q, 0, -198, 88, 13);
      inked(q, M.earthL, 3);
      return;
    }
    q.beginPath();
    q.moveTo(-90, -200);
    q.quadraticCurveTo(0, -178, 90, -200);
    q.lineTo(98, -4);
    q.quadraticCurveTo(0, 8, -98, -4);
    q.closePath();
    contour(q, '#F6E8C8', 8, M.sindoorL);
    inside(q, () => {
      q.fillStyle = tint(M.sindoor);
      q.fillRect(-110, -46, 220, 12);
      for (let i = 0; i < 11; i++) {
        poly(q, [
          [-104 + i * 20, -34],
          [-94 + i * 20, -16],
          [-84 + i * 20, -34],
        ]);
        inked(q, i % 2 ? M.haldi : M.neel, 1.4);
      }
      hatch(q, -110, -196, 220, 26, 11, M.ink, 1);
    });
    text(q, 'अगहनी', 0, -98, 50, tint(M.neelD) === M.paper ? M.ink : M.neelD, { display: true });
  });
}

/** Painted scooter facing right with its wheels on y = 0. `rider` is how present the rider is. */
export function scooter(c: Ctx, x: number, y: number, k: number, turn: number, rider: boolean) {
  at(c, x, y, k, 0, () => {
    wheel(c, -112, -42, 42, turn, M.sindoor);
    wheel(c, 122, -42, 42, turn, M.sindoor);
    stamp(c, 'scooter', { l: 180, r: 180, t: 250, b: -20 }, 0, 0, 1, (q) => {
      line(q, 100, -170, 66, -222, M.ink, 13);
      line(q, 100, -170, 66, -222, tint(M.neelL), 6);
      line(q, 44, -224, 80, -218, M.ink, 13);
      q.beginPath();
      q.moveTo(-168, -72);
      q.quadraticCurveTo(-158, -152, -70, -152);
      q.lineTo(-22, -84);
      q.lineTo(52, -80);
      q.quadraticCurveTo(78, -92, 84, -184);
      q.lineTo(114, -184);
      q.quadraticCurveTo(150, -110, 146, -74);
      q.lineTo(98, -58);
      q.lineTo(-60, -46);
      q.quadraticCurveTo(-118, -88, -168, -72);
      q.closePath();
      contour(q, M.haldi, 8, M.haldiP);
      fishMotif(q, -98, -112, 0.5, false, 1, 0);
      for (let i = 0; i < 4; i++) flower(q, -14 + i * 24, -68, 9, M.white, M.sindoor, 6, 1.1);
      for (let i = 0; i < 3; i++)
        flower(q, 104 + i * 6, -152 + i * 27, 11, M.sindoorL, M.white, 8, 1.2);
      rr(q, -152, -174, 124, 26, 12);
      contour(q, M.neel, 5, M.haldiL);
      ell(q, 126, -168, 14);
      contour(q, M.white, 4, M.haldi);
    });
    if (rider) {
      const x0 = -40;
      const y0 = -26;
      const h = 340;
      figure(c, x0, y0, h, RIDER_SEATED, {
        near: reach(x0, y0, h, false, 54, -224),
        far: reach(x0, y0, h, false, 70, -222),
        lean: 0.06,
      });
      // Bent leg on the footboard.
      stamp(c, 'rider-leg', { l: 70, r: 100, t: 190, b: -50 }, 0, 0, 1, (q) => {
        const leg = () => {
          q.beginPath();
          q.moveTo(-40, -160);
          q.quadraticCurveTo(12, -170, 26, -146);
          q.quadraticCurveTo(34, -120, 26, -84);
        };
        leg();
        q.strokeStyle = M.ink;
        q.lineWidth = 42;
        q.stroke();
        leg();
        q.strokeStyle = tint(M.neel);
        q.lineWidth = 34;
        q.stroke();
        q.beginPath();
        q.ellipse(38, -72, 28, 11, 0, 0, Math.PI * 2);
        inked(q, M.earthD, 2.4);
      });
    }
  });
}
