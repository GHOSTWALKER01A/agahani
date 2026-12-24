/**
 * People in the Mithila manner: face in profile, one large almond eye, frontal body, patterned
 * cloth. They are types, not portraits: a named likeness needs that person's signed consent.
 */
import { type Ctx, type Pt, at, ell, lerp, line, poly } from './lib';
import { M, contour, dots, flower, inked, inside, isBare, stamp, tint } from './mithila';

export interface Look {
  id: string;
  wear: 'sari' | 'dhoti' | 'kurta';
  /** Main cloth, second cloth and its edge. */
  main: string;
  second: string;
  edge: string;
  head: 'pallu' | 'gamcha' | 'bun' | 'short' | 'cap' | 'helmet';
  headCol?: string;
  /** Standing in water: drawn from the hip up. */
  wading?: boolean;
}
export interface Pose {
  /** Hand positions in hundredths of the body height: +x is the way the figure faces, -y is up. */
  near: Pt;
  far: Pt;
  flip?: boolean;
  lean?: number;
}

const BONE = 18;
function arm(c: Ctx, from: Pt, to: Pt, sleeve: string, bangles: boolean, bend: 1 | -1) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const full = Math.hypot(dx, dy) || 0.01;
  const d = Math.min(full, BONE * 1.98);
  const ux = dx / full;
  const uy = dy / full;
  const h = Math.sqrt(Math.max(0, BONE * BONE - (d / 2) ** 2)) * bend;
  const elbow: Pt = [from[0] + (ux * d) / 2 - uy * h, from[1] + (uy * d) / 2 + ux * h];
  const hand: Pt = [from[0] + ux * d, from[1] + uy * d];
  const path = () => {
    c.beginPath();
    c.moveTo(from[0], from[1]);
    c.quadraticCurveTo(
      lerp(from[0], elbow[0], 0.86),
      lerp(from[1], elbow[1], 0.86),
      (elbow[0] * 6 + hand[0]) / 7,
      (elbow[1] * 6 + hand[1]) / 7,
    );
    c.lineTo(hand[0], hand[1]);
  };
  path();
  c.strokeStyle = M.ink;
  c.lineWidth = 5.6;
  c.stroke();
  c.strokeStyle = tint(M.skin);
  c.lineWidth = 4.2;
  c.stroke();
  const sx = lerp(from[0], elbow[0], 0.62);
  const sy = lerp(from[1], elbow[1], 0.62);
  line(c, from[0], from[1], sx, sy, M.ink, 7);
  line(c, from[0], from[1], sx, sy, tint(sleeve), 5.6);
  const ax = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]);
  if (bangles)
    for (const t of [0.74, 0.82, 0.9]) {
      const bx = lerp(elbow[0], hand[0], t);
      const by = lerp(elbow[1], hand[1], t);
      line(
        c,
        bx - Math.sin(ax) * 2.9,
        by + Math.cos(ax) * 2.9,
        bx + Math.sin(ax) * 2.9,
        by - Math.cos(ax) * 2.9,
        M.ink,
        1.7,
      );
      line(
        c,
        bx - Math.sin(ax) * 2.6,
        by + Math.cos(ax) * 2.6,
        bx + Math.sin(ax) * 2.6,
        by - Math.cos(ax) * 2.6,
        tint(t === 0.82 ? M.sindoor : M.haldi),
        0.9,
      );
    }
  at(c, hand[0], hand[1], 1, ax, () => {
    ell(c, 2, 0, 3.6, 2.7);
    inked(c, M.skin, 0.8);
    for (const v of [-1.3, 0, 1.3]) line(c, 3.4, v, 6.6, v * 1.3, M.ink, 1.8);
    for (const v of [-1.3, 0, 1.3]) line(c, 3.2, v, 6.4, v * 1.3, tint(M.skin), 0.9);
  });
}

function face(c: Ctx, look: Look, hx: number, hy: number) {
  const woman = look.wear === 'sari' || look.head === 'bun';
  at(c, hx, hy, 1.12, 0, () => {
    // Hair behind the face.
    ell(c, -3.2, -1.4, 9.2, 10);
    c.fillStyle = M.ink;
    c.fill();
    if (look.head === 'bun') {
      ell(c, -12.6, 1.6, 4.8);
      c.fillStyle = M.ink;
      c.fill();
      flower(c, -12.6, 1.6, 4.2, M.sindoorL, M.haldi, 6, 0.5);
    }
    c.beginPath();
    c.moveTo(-1, -8.6);
    c.quadraticCurveTo(6.4, -8.8, 7.2, -3.4);
    c.quadraticCurveTo(9.6, -0.6, 12.6, 2.2);
    c.quadraticCurveTo(10.4, 3.2, 8.4, 2.9);
    c.quadraticCurveTo(10.4, 4, 8.7, 5);
    c.quadraticCurveTo(10, 6.2, 8.1, 6.8);
    c.quadraticCurveTo(7.8, 10, 3.6, 10.2);
    c.quadraticCurveTo(-4.4, 10, -6, 2.8);
    c.quadraticCurveTo(-7, -4, -1, -8.6);
    c.closePath();
    inked(c, M.skin, 1);
    line(c, 8.5, 4.9, 5.6, 4.7, tint(M.sindoor), 1.1);
    ell(c, 1.6, 4.4, 2.1);
    c.fillStyle = tint('#C9794B');
    c.fill();
    // The long almond eye.
    c.beginPath();
    c.moveTo(-3.2, -1.4);
    c.quadraticCurveTo(2.6, -6.2, 8.4, -1.6);
    c.quadraticCurveTo(2.8, 1.8, -3.2, -1.4);
    c.closePath();
    inked(c, M.white, 0.95);
    ell(c, 3.4, -1.9, 1.75);
    c.fillStyle = M.ink;
    c.fill();
    c.beginPath();
    c.moveTo(-3, -5);
    c.quadraticCurveTo(2.6, -8.4, 7, -5);
    c.strokeStyle = M.ink;
    c.lineWidth = 1.1;
    c.stroke();
    if (woman) {
      ell(c, 7, -6.2, 1);
      c.fillStyle = tint(M.sindoor);
      c.fill();
      c.beginPath();
      c.arc(9.6, 4.4, 2, 0, Math.PI * 2);
      c.strokeStyle = M.ink;
      c.lineWidth = 1.2;
      c.stroke();
      c.strokeStyle = tint(M.haldi);
      c.lineWidth = 0.6;
      c.stroke();
    } else if (look.head !== 'helmet') {
      c.beginPath();
      c.moveTo(8.6, 3.4);
      c.quadraticCurveTo(5, 2.4, 2.8, 4);
      c.strokeStyle = M.ink;
      c.lineWidth = 1.5;
      c.stroke();
    }
    ell(c, -3.4, 5, 1.7, 2.3);
    inked(c, M.haldi, 0.8);
  });
}

function headwear(c: Ctx, look: Look, hx: number, hy: number) {
  const col = look.headCol ?? look.main;
  at(c, hx, hy, 1.12, 0, () => {
    if (look.head === 'gamcha') {
      c.beginPath();
      c.moveTo(8, -4.4);
      c.quadraticCurveTo(10, -13.5, -1.4, -14);
      c.quadraticCurveTo(-13, -13, -11, -2.4);
      c.quadraticCurveTo(-1, -9, 8, -4.4);
      c.closePath();
      inked(c, col, 1.1);
      inside(c, () => {
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.moveTo(-13, -4 - i * 2.8);
          c.quadraticCurveTo(-1, -10.4 - i * 2.6, 10, -6 - i * 2.4);
          c.strokeStyle = isBare() ? M.ink : i % 2 ? M.haldiL : M.white;
          c.lineWidth = 0.8;
          c.stroke();
        }
      });
      c.beginPath();
      c.moveTo(-10.6, -4);
      c.quadraticCurveTo(-17, 1, -14.4, 9);
      c.lineTo(-10, 7);
      c.quadraticCurveTo(-11.4, 1.4, -8.6, -3);
      c.closePath();
      inked(c, col, 1);
    } else if (look.head === 'cap') {
      c.beginPath();
      c.moveTo(9, -5);
      c.quadraticCurveTo(7, -13, -2, -13);
      c.quadraticCurveTo(-12, -12, -11, -3);
      c.quadraticCurveTo(-2, -7.6, 9, -5);
      c.closePath();
      inked(c, col, 1.1);
    } else if (look.head === 'helmet') {
      c.beginPath();
      c.moveTo(9.4, -4);
      c.quadraticCurveTo(9.4, -14.6, -2, -14.6);
      c.quadraticCurveTo(-14, -13, -12, 4);
      c.lineTo(-6, 5);
      c.quadraticCurveTo(-5, -4, 9.4, -4);
      c.closePath();
      inked(c, col, 1.1);
    }
  });
}

/** Everything but the arms, cached: the arms move, the rest does not. */
function body(c: Ctx, look: Look) {
  const hx = 0.4;
  const hy = -87.6;
  if (look.head === 'pallu') {
    c.beginPath();
    c.moveTo(8.4, -97.4);
    c.quadraticCurveTo(-4, -106.4, -13, -95);
    c.quadraticCurveTo(-19.6, -80, -15.4, -60);
    c.quadraticCurveTo(-10, -56, -5, -60);
    c.lineTo(3, -76);
    c.closePath();
    contour(c, look.main, 2.1, look.edge);
  }
  c.beginPath();
  c.moveTo(-3.4, -80);
  c.lineTo(-3.8, -72);
  c.lineTo(4.6, -72);
  c.lineTo(4, -80);
  c.closePath();
  inked(c, M.skin, 0.9);

  if (!look.wading) {
    if (look.wear === 'sari') {
      for (const d of [-7, 7.4]) {
        ell(c, d + 2.4, -1.2, 5, 1.9);
        inked(c, M.skin, 0.9);
        line(c, d + 5.4, -1.4, d + 7, -1.2, tint(M.sindoor), 1);
        line(c, d - 1.8, -3.6, d + 2.4, -3.6, tint(M.haldi), 1);
      }
    } else {
      for (const d of [-6.4, 6.8]) {
        poly(c, [
          [d - 2.7, -30],
          [d + 2.9, -30],
          [d + 2.3, -2.4],
          [d - 2.1, -2.4],
        ]);
        inked(c, look.wear === 'kurta' ? look.second : M.skin, 0.9);
        ell(c, d + 2.4, -1.4, 5.2, 2);
        inked(c, look.wear === 'kurta' ? M.earthD : M.skin, 0.9);
      }
    }
  }
  // Lower cloth.
  if (look.wear === 'sari') {
    const hem = look.wading ? -32 : -4.6;
    const w = look.wading ? 12.6 : 18.6;
    c.beginPath();
    c.moveTo(-7.4, -51);
    c.bezierCurveTo(-11.6, -38, -w + 1, hem - 14, -w, hem);
    c.quadraticCurveTo(0, hem + 4.4, w, hem);
    c.bezierCurveTo(w - 1, hem - 14, 12, -38, 8.4, -51);
    c.closePath();
    contour(c, look.main, 2.3, look.edge);
    inside(c, () => {
      dots(c, -20, -50, 40, 34, 4.4, 0.55, isBare() ? M.ink : look.edge);
      c.beginPath();
      for (let i = -3; i <= 3; i++) {
        c.moveTo(i * 1.2 + 1, -50);
        c.quadraticCurveTo(i * 2.2, -28, i * 2.7, hem);
      }
      c.strokeStyle = M.ink;
      c.lineWidth = 0.5;
      c.stroke();
      if (!look.wading) {
        c.beginPath();
        c.moveTo(-21, -10.4);
        c.quadraticCurveTo(0, -5.6, 21, -10.4);
        c.lineTo(21, 2);
        c.lineTo(-21, 2);
        c.closePath();
        inked(c, look.second, 0.8);
        for (let i = -9; i <= 9; i++) {
          const y = -8.4 + (1 - (i / 9) ** 2) * 2.3;
          poly(c, [
            [i * 2.1 - 1, y + 4.6],
            [i * 2.1, y + 1],
            [i * 2.1 + 1, y + 4.6],
          ]);
          inked(c, look.edge, 0.4);
        }
      }
    });
  } else if (look.wear === 'dhoti') {
    c.beginPath();
    c.moveTo(-8.6, -51);
    c.bezierCurveTo(-13, -40, -14.6, -30, -12.4, -20);
    c.quadraticCurveTo(-6, -15.4, -0.8, -22);
    c.quadraticCurveTo(6, -15.4, 13, -20);
    c.bezierCurveTo(15, -30, 13, -40, 9, -51);
    c.closePath();
    contour(c, look.main, 2.1);
    inside(c, () => {
      c.beginPath();
      for (let i = -5; i <= 5; i++) {
        c.moveTo(0.4 + i * 0.6, -50);
        c.quadraticCurveTo(i * 2.4, -36, i * 2.7, -16);
      }
      c.strokeStyle = M.ink;
      c.lineWidth = 0.5;
      c.stroke();
      line(c, -14, -23.6, -1, -25.4, tint(look.edge), 1.5);
      line(c, 0, -25.4, 15, -23.6, tint(look.edge), 1.5);
    });
  }
  // Upper cloth.
  const waist = look.wear === 'kurta' ? -36 : -49;
  c.beginPath();
  c.moveTo(-11, -73);
  c.bezierCurveTo(-12.4, -62, -8.4, -57, look.wear === 'kurta' ? -10 : -7.8, waist);
  c.quadraticCurveTo(0, waist + 2.6, look.wear === 'kurta' ? 10.6 : 8.6, waist);
  c.bezierCurveTo(9, -57, 13, -62, 11.8, -73);
  c.quadraticCurveTo(0.4, -77.6, -11, -73);
  c.closePath();
  contour(c, look.second, 2.1, look.wear === 'sari' ? look.edge : M.paper);
  inside(c, () => {
    if (look.wear === 'sari') dots(c, -14, -74, 28, 26, 3.4, 0.5, isBare() ? M.ink : look.edge);
    else {
      c.beginPath();
      for (let i = -4; i <= 4; i++) {
        c.moveTo(i * 2.9, -76);
        c.lineTo(i * 2.6, waist + 3);
      }
      c.strokeStyle = M.ink;
      c.lineWidth = 0.4;
      c.stroke();
    }
  });
  if (look.wear === 'sari') {
    c.beginPath();
    c.moveTo(-12, -74.6);
    c.quadraticCurveTo(-4, -76.6, -1, -75.6);
    c.quadraticCurveTo(3, -62, 9, -50.6);
    c.lineTo(-3, -49.6);
    c.quadraticCurveTo(-10.4, -61, -12, -74.6);
    c.closePath();
    contour(c, look.main, 1.9, look.edge);
    inside(c, () => dots(c, -14, -74, 24, 26, 3.8, 0.5, isBare() ? M.ink : look.edge));
  } else {
    // Gamcha over one shoulder.
    c.beginPath();
    c.moveTo(-10, -75);
    c.lineTo(-3.6, -76.4);
    c.lineTo(-2.4, -54);
    c.lineTo(-8.6, -54);
    c.closePath();
    inked(c, look.headCol ?? look.edge, 0.9);
    for (let i = 0; i < 6; i++)
      line(
        c,
        -9 + i * 0.2,
        -72 + i * 3.2,
        -3.2 + i * 0.1,
        -73 + i * 3.2,
        isBare() ? M.ink : M.white,
        0.7,
      );
  }
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    ell(c, lerp(-4.4, 5.2, t), -73.6 + Math.sin(t * Math.PI) * 4.6, 0.95);
    inked(c, look.wear === 'sari' ? M.haldi : M.sindoor, 0.5);
  }
  face(c, look, hx, hy);
  headwear(c, look, hx, hy);
  if (look.head === 'pallu') {
    c.beginPath();
    c.moveTo(8.8, -97);
    c.quadraticCurveTo(-3, -104.4, -10.4, -94);
    c.quadraticCurveTo(-13.6, -84, -8.6, -75);
    c.quadraticCurveTo(-9.4, -88, -1.4, -94);
    c.quadraticCurveTo(4, -96.6, 8.8, -97);
    c.closePath();
    contour(c, look.main, 1.9, look.edge);
  }
}

/** Draws a figure `h` pixels tall with the feet at (x, y). `hold` draws props between the arms. */
export function figure(
  c: Ctx,
  x: number,
  y: number,
  h: number,
  look: Look,
  pose: Pose,
  hold?: () => void,
) {
  const k = h / 100;
  c.save();
  c.translate(x, y);
  c.scale(pose.flip ? -k : k, k);
  if (pose.lean) {
    c.translate(0, -48);
    c.rotate(pose.lean);
    c.translate(0, 48);
  }
  const women = look.wear === 'sari';
  arm(c, [10.4, -71], pose.far, look.second, women, 1);
  // Cached at the size it is shown, in body units.
  const S = 6;
  c.save();
  c.scale(1 / S, 1 / S);
  stamp(c, `body-${look.id}`, { l: 27 * S, r: 27 * S, t: 108 * S, b: 5 * S }, 0, 0, 1, (q) => {
    q.scale(S, S);
    if (look.wading) {
      q.beginPath();
      q.rect(-27, -108, 54, 74);
      q.clip();
    }
    body(q, look);
  });
  c.restore();
  hold?.();
  arm(c, [-9, -70.6], pose.near, look.second, women, 1);
  c.restore();
}
