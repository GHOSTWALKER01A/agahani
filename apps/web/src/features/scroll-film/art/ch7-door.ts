/**
 * Chapter 7, frames 708-791: three packs into a cloth bag, the ride down the lane, the bell, and the
 * door opening into light.
 */
import { type Ctx, type Stage, TAU, at, ease, faded, glide, lerp, seg } from './lib';
import { M, frieze, halo, isBare, leaf, painted, still, underField } from './mithila';
import { figure } from './figures';
import { katoriSide } from './grains';
import { CHILD, MOTHER, RIDER, SHOPKEEPER, foot, reach } from './scenery';
import { ORDERED, SHELF, shelfPouch, shelfSpots, storeWall } from './ch6-pouch';
import { BELL, bell, clothBag, doorLeaves, lane, lanePicture, laneWidth, scooter } from './street';

/** Paper colour of the end slate. */
export const CREAM = '#FAF8F4';

/* ---------- the Kadma store ---------- */

const bagAt = (P: boolean) => (P ? { x: 360, y: 898, h: 176 } : { x: 800, y: 806, h: 196 });

function counter(s: Stage) {
  const { c, W, H, P } = s;
  const y = P ? 886 : 794;
  still(c, `counter${W}`, 0, y - 6, W, H - y + 6, (q) => {
    underField(q, W, y + 30, H, 0, M.earth, M.haldiL);
    frieze(q, W, y, 36, 0);
  });
}

function shop(s: Stage) {
  const { c, f, P } = s;
  storeWall(s);
  const spots = shelfSpots(P);
  SHELF.forEach((slug, i) => {
    if (ORDERED.includes(slug)) return;
    const p = spots[i] as { x: number; y: number; h: number };
    shelfPouch(c, s, slug, p.x, p.y, p.h);
  });
  const b = bagAt(P);
  // The counter, the bag and the shopkeeper are drawn in ink, then coloured.
  const ink = ease(f, 707, 710);
  const col = seg(f, 709, 716);
  const packs = ORDERED.map((slug, n) => {
    const p = spots[SHELF.indexOf(slug)] as { x: number; y: number; h: number };
    const t = glide(f, 708 + n * 0.5, 726, 0.04);
    return {
      slug,
      x: lerp(p.x, b.x + (n - 1) * b.h * 0.24, t),
      y: lerp(p.y, b.y - b.h * 1.02, t),
      h: lerp(p.h, b.h * 0.8, t),
      rot: (n - 1) * 0.08 * t,
    };
  });
  const last = packs[2] as (typeof packs)[number];
  const keeper = P ? { x: 604, y: 1128, h: 430 } : { x: 1138, y: 1042, h: 540 };
  const set = { ink, bloom: col, from: [keeper.x, b.y - 100] as [number, number] };
  painted(s, set, (q) => {
    figure(q.c, keeper.x, keeper.y, keeper.h, SHOPKEEPER, {
      far: reach(
        keeper.x,
        keeper.y,
        keeper.h,
        true,
        last.x + last.h * 0.22,
        last.y + last.h * 0.12,
      ),
      near: reach(keeper.x, keeper.y, keeper.h, true, b.x + b.h * 0.5, b.y - b.h * 0.8),
      flip: true,
    });
    counter(q);
    const bowls = ['chana-dal', 'everyday-rice', 'tur-dal'] as const;
    (P ? [92, 196] : [1310, 1430, 1550]).forEach((x, i) =>
      katoriSide(q.c, bowls[i] ?? 'besan', x, b.y, P ? 44 : 52, 1),
    );
    clothBag(q.c, b.x, b.y, b.h, 'back');
  });
  for (const p of packs) shelfPouch(c, s, p.slug, p.x, p.y, p.h, p.rot);
  s.mark?.('packs', last.x, last.y, 'subject');
  painted(s, set, (q) => clothBag(q.c, b.x, b.y, b.h, 'front'));
}

/* ---------- the lane and the door ---------- */

/** Where the painting stands: door position on screen, scale, and how far the lane has moved. */
function view(s: Stage) {
  const { f, P, W } = s;
  const g = lane(P);
  const cam = g.travel * glide(f, 722, 752, 0.3);
  const z = 1 + 0.2 * ease(f, 752, 791);
  const x = lerp(g.door - cam, W / 2, glide(f, 756, 784, 0.2));
  return { ...g, cam, z, x };
}

/** Rays and rings that pour out of the open door. */
function light(c: Ctx, x: number, y: number, k: number, t: number, f: number) {
  if (t <= 0 || isBare()) return;
  faded(c, t, () => {
    halo(c, x, y, 330 * k, 1);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU + f * 0.002;
      const from = 250 * k;
      leaf(
        c,
        x + Math.cos(a) * from,
        y + Math.sin(a) * from,
        (i % 2 ? 420 : 560) * k,
        (i % 2 ? 20 : 30) * k,
        a,
        i % 2 ? M.white : M.haldiP,
        1.6,
      );
    }
  });
}

function laneScene(s: Stage) {
  const { c, W, P, f } = s;
  const v = view(s);
  const g = v.ground;
  c.save();
  c.translate(v.x, g);
  c.scale(v.z, v.z);
  c.translate(-v.door, -g);
  still(c, `lane${W}`, 0, 0, laneWidth(s), v.floor + 4, (q) => lanePicture(s, q));

  const open = ease(f, 767, 779);
  at(c, v.door, g, v.k, 0, () => {
    if (open > 0) {
      // The family inside, in front of a ring of light.
      c.save();
      c.beginPath();
      c.rect(-132, -462, 264, 462);
      c.clip();
      halo(c, 0, -300, 236, open);
      const wave = Math.sin(f * 0.35) * 2;
      // The child looks out from behind the mother.
      figure(c, 88, -2, 236, CHILD, { near: [20, -50], far: [-14, -44 + wave], flip: true });
      const m = { x: 4, y: -2, h: 384 };
      const give = ease(f, 770, 777);
      figure(c, m.x, m.y, m.h, MOTHER, {
        near: reach(m.x, m.y, m.h, true, lerp(30, -66, give), -190),
        far: reach(m.x, m.y, m.h, true, lerp(20, -84, give), -210),
        flip: true,
      });
      c.restore();
    }
    doorLeaves(c, open);
    bell(c, ease(f, 760, 762) * (1 - ease(f, 766, 769)));
  });
  s.mark?.('door', v.door, g - 240, f < 752 ? 'background' : 'subject');

  // The scooter keeps to the middle of the lane, then stops short of the door.
  const near = P ? 312 : 412;
  const ride = lerp(P ? 330 : 690, v.door - v.travel - near, glide(f, 722, 752, 0.3));
  const sx = ride + v.cam;
  const sy = g + (P ? 34 : 40);
  const down = ease(f, 748, 753);
  const k = P ? 0.8 : 0.96;
  scooter(c, sx, sy, k, v.cam * 0.021, down < 0.5);
  if (down < 0.5) {
    clothBag(c, sx + 62 * k, sy - 74 * k, 92 * k, 'back');
    clothBag(c, sx + 62 * k, sy - 74 * k, 92 * k, 'front');
  }
  s.mark?.('scooter', sx, sy, 'subject');

  if (down >= 0.5) {
    // The rider walks up, rings, and hands the bag over.
    const h = 372 * v.k;
    const stop = v.door + (P ? -262 : -292) * v.k;
    const give = ease(f, 769, 777);
    const x = lerp(sx - 24 * k, stop, glide(f, 749, 762, 0.15)) + give * 34 * v.k;
    const y = sy - 4;
    const ring = ease(f, 758, 762) * (1 - ease(f, 766, 770));
    const hang = { x: x + 34 * v.k, y: y - 142 * v.k };
    const gift = { x: v.door - 116 * v.k, y: g - 196 * v.k };
    const hx = lerp(hang.x, gift.x, give);
    const hy = lerp(hang.y, gift.y, give);
    const b = { x: v.door + BELL.x * v.k, y: g + BELL.y * v.k };
    const bagH = 98 * v.k;
    figure(c, x, y, h, RIDER, {
      far: reach(
        x,
        y,
        h,
        false,
        lerp(lerp(x + 46 * v.k, b.x - 4, ring), gift.x, give),
        lerp(lerp(y - 150 * v.k, b.y, ring), gift.y + 6, give),
      ),
      near: reach(x, y, h, false, hx, hy),
    });
    const bag = { x: hx, y: hy + bagH * 1.34 };
    clothBag(c, bag.x, bag.y, bagH, 'back');
    clothBag(c, bag.x, bag.y, bagH, 'front');
    s.mark?.('rider', x, y - h / 2, 'subject');
  }
  c.restore();

  const spill = ease(f, 774, 785);
  light(c, v.x, g - 250 * v.k * v.z, v.k * v.z, spill * 0.92, f);
  foot(s, 'lane', 0, M.neelD, M.sindoorL);
}

export function drawDoor(s: Stage) {
  const { c, W, H, f, P } = s;
  if (f < 734) shop(s);
  if (f >= 719) {
    const b = bagAt(P);
    painted(
      s,
      { ink: ease(f, 719, 725), bloom: seg(f, 721, 734), from: [b.x, b.y - 100] },
      laneScene,
    );
  }
  // The light washes everything to the paper of the end slate.
  const t = seg(f, 776, 790);
  if (t <= 0) return;
  const v = view(s);
  const y = v.ground - 250 * v.k * v.z;
  const far = Math.hypot(Math.max(v.x, W - v.x), Math.max(y, H - y));
  const feather = far * 0.6;
  const r = t * (far + feather);
  const wash = c.createRadialGradient(v.x, y, Math.max(0, r - feather), v.x, y, r + 1);
  wash.addColorStop(0, CREAM);
  wash.addColorStop(1, 'rgba(250,248,244,0)');
  c.fillStyle = t >= 1 ? CREAM : wash;
  c.fillRect(0, 0, W, H);
}
