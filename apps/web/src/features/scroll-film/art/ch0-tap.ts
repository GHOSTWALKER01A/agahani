/** Chapter 0, frames 0-71: tap Buy Now, fall through the screen, land in a field at sunrise. */
import {
  type Ctx,
  type Stage,
  K,
  TAU,
  alpha,
  at,
  clamp,
  ease,
  easeIn,
  ell,
  faded,
  fillStroke,
  glow,
  kachni,
  lerp,
  line,
  mix,
  poly,
  rnd,
  rr,
  seg,
  smooth,
} from './lib';
import { drawFields } from './ch1-fields';
import {
  M,
  contour,
  flower,
  frieze,
  inked,
  inside,
  paper,
  parrot,
  scatter,
  stamp,
  still,
  surya,
  tint,
  treeMotif,
  trellis,
  underField,
} from './mithila';
import { sunAt } from './sky';
import { shelfPouch } from './ch6-pouch';
import { text } from './pouch';

const DOT = { x: -125, y: 8 };
const DOT_R = 5.2;
const CELL = 40;

/** Brass water pot. */
function lota(c: Ctx, x: number, y: number, k: number, kind: 0 | 1) {
  stamp(c, `lota${kind}`, { l: 62, r: 62, t: 132, b: 6 }, x, y, k, (q) => {
    ell(q, 0, -50, 52, 48);
    contour(q, kind ? M.sindoor : M.haldi, 6, M.haldiP);
    inside(q, () => {
      q.fillStyle = tint(kind ? M.haldi : M.sindoor);
      q.fillRect(-60, -64, 120, 26);
      for (let i = -3; i <= 3; i++) flower(q, i * 17, -51, 10, M.white, M.neel, 8, 1);
    });
    poly(q, [
      [-24, -96],
      [24, -96],
      [34, -122],
      [-34, -122],
    ]);
    contour(q, kind ? M.sindoor : M.haldi, 5, M.haldiP);
  });
}

/** Neel kitchen wall with a painted window on the dawn. Page text sits on the calm part. */
function kitchen(s: Stage) {
  const { c, W, H, P } = s;
  still(c, `kitchen${W}`, 0, 0, W, H, (q) => {
    trellis(q, W, 0, H, M.neelD, M.neelL, P ? 96 : 116);
    const x = P ? 40 : 800;
    const w = P ? 640 : 740;
    const top = P ? 96 : 60;
    const sill = P ? 560 : 560;
    q.beginPath();
    q.moveTo(x, sill);
    q.lineTo(x, top + 170);
    q.quadraticCurveTo(x + w * 0.1, top + 20, x + w / 2, top);
    q.quadraticCurveTo(x + w * 0.9, top + 20, x + w, top + 170);
    q.lineTo(x + w, sill);
    q.closePath();
    contour(q, M.haldiP, 20, M.haldi);
    inside(q, () => {
      q.save();
      q.translate(x, 0);
      scatter(q, 0, w, top + 40, sill - 160, 0, 17, 92);
      q.restore();
      surya(q, P ? 604 : 1414, P ? 330 : 290, P ? 44 : 56, 0.15);
      for (let i = 0; i < 8; i++)
        treeMotif(q, x + 20 + i * (w / 7), sill + 6, P ? 0.52 : 0.6, (i % 3) as 0 | 1 | 2);
    });
    q.beginPath();
    q.rect(x - 24, sill, w + 48, 24);
    contour(q, M.sindoor, 7, M.haldiL);
    parrot(q, P ? 92 : 852, sill - 34, P ? 0.9 : 1.05, false);
    const shelf = P ? 838 : 722;
    underField(q, W, shelf + 36, H, 0, M.earth, M.haldiL);
    frieze(q, W, shelf, 40, 0);
    for (const [px, k, kind] of (P
      ? [
          [104, 1.05, 0],
          [628, 1.2, 1],
        ]
      : [
          [742, 1.05, 1],
          [1392, 1.25, 0],
          [1510, 0.95, 1],
        ]) as [number, number, 0 | 1][])
      lota(q, px, shelf + 6, k, kind);
  });
}

/** Hand, bangles and sleeve that hold the phone, in phone units. */
function grip(c: Ctx) {
  for (let i = 0; i < 4; i++) {
    rr(c, -218, -40 + i * 74, 76, 60, 28);
    contour(c, M.skin, 6);
    ell(c, -196, -10 + i * 74, 7);
    inked(c, M.sindoor, 1.2);
  }
  c.beginPath();
  c.moveTo(60, 250);
  c.bezierCurveTo(230, 210, 256, 330, 232, 430);
  c.quadraticCurveTo(212, 500, 190, 560);
  c.lineTo(10, 560);
  c.quadraticCurveTo(-40, 490, -84, 420);
  c.closePath();
  contour(c, M.skin, 7);
  flower(c, 82, 470, 34, M.sindoor, M.haldiL, 12, 1.5);
  for (let i = 0; i < 5; i++) {
    rr(c, -6, 536 + i * 17, 212, 15, 7);
    inked(c, i % 2 ? M.haldi : M.sindoor, 2.4);
  }
  rr(c, -26, 622, 252, 640, 14);
  contour(c, M.dhaan, 9, M.haldiL);
  for (let i = 0; i < 6; i++) flower(c, 4 + i * 39, 656, 14, M.haldiL, M.sindoor, 8, 1.3);
  line(c, -22, 684, 222, 684, M.ink, 2);
  for (let r = 0; r < 12; r++)
    for (let i = 0; i < 4; i++)
      flower(c, 8 + (r % 2) * 28 + i * 54, 726 + r * 48, 9, M.dhaanL, M.white, 6, 1.1);
}

function phoneBody(c: Ctx) {
  rr(c, -194, -394, 388, 788, 50);
  contour(c, M.neelD, 9, M.haldiL);
}

/** Hand reaching up from below: the pointing finger's tip is at (x, y). */
function tapHand(c: Ctx, x: number, y: number, size: number, rot: number) {
  stamp(
    c,
    'tap-hand',
    { l: 60, r: 130, t: 12, b: 960 },
    x,
    y,
    size / 100,
    (q) => {
      q.beginPath();
      q.moveTo(0, 0);
      q.quadraticCurveTo(15, 2, 17, 26);
      q.lineTo(20, 74);
      q.quadraticCurveTo(58, 66, 84, 96);
      q.quadraticCurveTo(104, 128, 88, 176);
      q.lineTo(80, 262);
      q.lineTo(-22, 262);
      q.quadraticCurveTo(-30, 188, -22, 150);
      q.quadraticCurveTo(-18, 90, -15, 26);
      q.quadraticCurveTo(-13, 2, 0, 0);
      q.closePath();
      contour(q, M.skin, 7);
      rr(q, -7, 7, 14, 18, 7);
      inked(q, M.sindoorL, 1.6);
      for (const d of [38, 60]) {
        q.beginPath();
        q.moveTo(d, 92);
        q.quadraticCurveTo(d + 8, 118, d - 2, 146);
        q.strokeStyle = M.ink;
        q.lineWidth = 2.6;
        q.stroke();
      }
      // Mehndi on the back of the hand.
      flower(q, 28, 178, 30, M.sindoor, M.haldiL, 12, 1.4);
      for (let i = 0; i < 5; i++) {
        ell(q, 0, 44 + i * 18, 3.4);
        inked(q, M.sindoor, 0.8);
      }
      for (let i = 0; i < 5; i++) {
        rr(q, -34, 232 + i * 14, 124, 12, 6);
        inked(q, i % 2 ? M.sindoor : M.haldi, 2.2);
      }
      rr(q, -40, 304, 136, 640, 12);
      contour(q, M.dhaan, 8, M.haldiL);
      for (let i = 0; i < 4; i++) flower(q, -14 + i * 28, 334, 11, M.haldiL, M.sindoor, 8, 1.2);
      for (let r = 0; r < 12; r++)
        for (let i = 0; i < 3; i++)
          flower(q, -16 + (r % 2) * 18 + i * 36, 380 + r * 46, 8, M.dhaanL, M.white, 6, 1);
    },
    { rot },
  );
}

function cart(c: Ctx, s: Stage, press: number) {
  text(c, 'agahani.in', 0, -322, 20, K.haldiL);
  text(c, 'Your basket', -138, -272, 21, K.neel, { align: 'left' });
  const rows = [
    ['katarni-rice', 'Aromatic rice'],
    ['tur-dal', 'Arhar dal'],
    ['makhana', 'Makhana'],
  ] as const;
  rows.forEach(([slug, name], i) => {
    const y = -196 + i * 122;
    rr(c, -156, y - 52, 312, 106, 14);
    fillStroke(c, '#FFFFFF', '#DED6C6', 2);
    shelfPouch(c, s, slug, -118, y, 92);
    text(c, name, -74, y - 18, 19, K.ink, { align: 'left' });
    line(c, -72, y + 10, 30, y + 10, '#C9C3BB', 7);
    line(c, -72, y + 28, -10, y + 28, '#E2DED8', 7);
  });
  const dip = press * 4;
  rr(c, -150, 208 + dip, 300, 68 - dip, 16);
  fillStroke(c, mix(K.haldi, K.haldiL, press * 0.5), K.neelD, 3);
  text(c, 'Buy now', 0, 243 + dip / 2, 26, K.neelD);
}

function orderCard(c: Ctx, f: number) {
  text(c, 'agahani.in', 0, -322, 20, K.haldiL);
  rr(c, -156, -120, 312, 210, 18);
  fillStroke(c, '#FFFFFF', '#DED6C6', 2);
  text(c, 'Order placed · 3 packs', 0, -76, 22, K.neel);
  line(c, DOT.x, DOT.y, DOT.x + 250, DOT.y, '#D8D0C2', 3);
  const pulse = 0.5 + 0.5 * Math.sin(((f - 25) / 9) * TAU);
  for (let i = 5; i >= 0; i--) {
    ell(c, DOT.x + i * 50, DOT.y, i ? 4.6 : DOT_R);
    fillStroke(c, i ? '#FFFFFF' : K.haldiM, i ? '#B9AF9F' : null, 1.6);
  }
  ell(c, DOT.x, DOT.y, DOT_R + 4 + pulse * 5);
  c.strokeStyle = alpha(K.haldi, 0.7 - pulse * 0.4);
  c.lineWidth = 1.6;
  c.stroke();
  text(c, 'Harvest', DOT.x + 6, DOT.y + 32, 14, K.neel);
  line(c, -110, 66, 110, 66, '#E9E2D4', 7);
}

/** The screen once the dot's light has filled it: painted paper and sun with the phone's pixel grid. */
function screenSky(s: Stage, grid: number) {
  const { c, W, H } = s;
  paper(c, W, H, 0);
  const sun = sunAt(s);
  glow(c, sun.x, sun.y, W * 0.7, '#F3CC62', 0.6);
  surya(c, sun.x, sun.y, sun.r, s.f * 0.004);
  if (grid > 0) {
    c.strokeStyle = alpha('#7A4B12', 0.2 * grid);
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 0; x <= W; x += CELL) {
      c.moveTo(x, 0);
      c.lineTo(x, H);
    }
    for (let y = 0; y <= H; y += CELL) {
      c.moveTo(0, y);
      c.lineTo(W, y);
    }
    c.stroke();
  }
}

export function drawTap(s: Stage) {
  const { c, W, H, P, f } = s;
  if (f >= 61) {
    drawFields(s);
    const t = seg(f, 60, 71);
    if (t < 1) {
      const sun = sunAt(s);
      c.save();
      c.beginPath();
      for (let gy = 0, n = 0; gy < H; gy += CELL) {
        for (let gx = 0; gx < W; gx += CELL, n++) {
          const far = clamp(Math.hypot(gx - sun.x, gy - sun.y) / (W * 0.75));
          if (rnd(n, 9) * 0.55 + (1 - far) * 0.42 >= t) c.rect(gx, gy, CELL + 0.5, CELL + 0.5);
        }
      }
      c.clip();
      screenSky(s, 1);
      c.restore();
    }
    return;
  }

  const base = P ? { x: 360, y: 455, s: 0.88 } : { x: 1090, y: 462, s: 0.95 };
  const tilt = (8 * Math.PI) / 180;
  const rot = lerp(tilt, 0, ease(f, 27, 50));
  const rest = {
    x: base.x + base.s * 1.05 * (DOT.x * Math.cos(tilt) - DOT.y * Math.sin(tilt)),
    y: base.y + base.s * 1.05 * (DOT.x * Math.sin(tilt) + DOT.y * Math.cos(tilt)),
  };
  const sun = sunAt(s);
  const zoomEnd = sun.r / DOT_R;
  const dive = seg(f, 25, 60);
  const k =
    f <= 24
      ? base.s * lerp(1, 1.05, smooth(f / 24))
      : base.s *
        1.05 *
        Math.exp(Math.log(zoomEnd / (base.s * 1.05)) * lerp(easeIn(dive), smooth(dive), 0.55));
  const go = ease(f, 25, 58);
  const tx = lerp(rest.x, sun.x, go);
  const ty = lerp(rest.y, sun.y, go);
  const wash = ease(f, 47, 60);

  if (wash < 1) {
    const z = 1 + 0.03 * smooth(clamp(f / 24)) + 0.5 * easeIn(dive);
    at(c, W / 2, H / 2, z, 0, () => at(c, -W / 2, -H / 2, 1, 0, () => kitchen(s)));
    c.save();
    c.translate(tx, ty);
    c.rotate(rot);
    c.scale(k, k);
    c.translate(-DOT.x, -DOT.y);
    // The hand that holds the phone, then the phone. Reused until the view is close enough to tell.
    if (k < 1.7) {
      stamp(c, 'grip', { l: 232, r: 262, t: 52, b: 1272 }, 0, 0, 1, grip);
      stamp(c, 'phone', { l: 206, r: 206, t: 406, b: 406 }, 0, 0, 1, phoneBody);
    } else {
      if (k < 4) grip(c);
      phoneBody(c);
    }
    rr(c, -180, -380, 360, 760, 38);
    fillStroke(c, K.paper, null);
    c.save();
    c.clip();
    c.fillStyle = K.neel;
    c.fillRect(-180, -380, 360, 88);
    kachni(c, -180, -300, 360, 8, 7, alpha(K.haldi, 0.8), 1.6);
    const press = ease(f, 17, 20) * (1 - ease(f, 20, 24));
    const swap = ease(f, 23, 29);
    faded(c, 1 - swap, () => cart(c, s, press));
    faded(c, swap, () => orderCard(c, f));
    const rip = seg(f, 18, 27);
    if (rip > 0 && rip < 1) {
      ell(c, 52, 243, 30 + rip * 250);
      c.strokeStyle = alpha(K.haldiM, (1 - rip) * 0.9);
      c.lineWidth = 16 * (1 - rip) + 2;
      c.stroke();
      ell(c, 52, 243, 20 + rip * 190);
      c.fillStyle = alpha(K.haldiL, (1 - rip) * 0.35);
      c.fill();
    }
    c.restore();
    if (k < 3) {
      const inn = ease(f, 1, 18);
      const out = ease(f, 23, 36);
      const hx = lerp(210, 56, inn) + out * 210;
      const hy = lerp(430, 250, inn) + out * 230 - 5 * press;
      tapHand(c, hx, hy, 92, -0.5);
    }
    c.restore();
    glow(
      c,
      tx,
      ty,
      lerp(20, sun.r * 4, go) * clamp(k / 2, 0.4, 1.6),
      '#FFD873',
      0.75 * ease(f, 28, 46),
    );
    s.mark?.('dot', tx, ty, 'subject');
  }
  faded(c, wash, () => screenSky(s, ease(f, 50, 59)));
}
