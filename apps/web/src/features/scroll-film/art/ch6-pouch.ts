/** Chapter 6, frames 588-707: border drawn on, 360 degree turn at 4 degrees a frame, seven on the shelf. */
import type { PublicProductSlug } from '@agahani/shared';
import {
  type Ctx,
  type Stage,
  EMPTY_ASSETS,
  at,
  clamp,
  ease,
  faded,
  glide,
  lerp,
  line,
  poly,
  rr,
  sprite,
} from './lib';
import {
  M,
  bloomed,
  contour,
  flower,
  frieze,
  halo,
  hatch,
  inked,
  inside,
  isBare,
  leaf,
  stamp,
  still,
  trellis,
} from './mithila';
import { heroPouch } from './ch5-pour';
import { night } from './night';
import { PH, PW, kalamAt, placePouch, pouchBack, pouchFront, pouchTurn } from './pouch';

/** Shelf order. The three ordered packs sit together so one person can take them at 708. */
export const SHELF: PublicProductSlug[] = [
  'everyday-rice',
  'besan',
  'katarni-rice',
  'makhana',
  'tur-dal',
  'chana-dal',
  'sattu',
];
export const ORDERED: PublicProductSlug[] = ['katarni-rice', 'makhana', 'tur-dal'];

/** Angle of the pouch: 600 = 0, 601 = 4, 645 = 180, 689 = 356, 690 = 360. */
export function turnDeg(f: number) {
  return clamp((f - 600) * 4, 0, 360);
}

export function shelfSpots(P: boolean): { x: number; y: number; h: number }[] {
  if (P) {
    const row = (n: number, i: number, y: number) => ({
      x: 360 + (i - (n - 1) / 2) * 138,
      y: y + 7,
      h: 200,
    });
    // Four on the top shelf, the ordered three below.
    return [
      row(4, 0, 258),
      row(4, 1, 258),
      row(3, 0, 572),
      row(3, 1, 572),
      row(3, 2, 572),
      row(4, 2, 258),
      row(4, 3, 258),
    ];
  }
  return SHELF.map((_, i) => ({ x: 800 + (i - 3) * 208, y: 402, h: 276 }));
}
export function shelfLines(P: boolean) {
  return P ? [370, 684] : [544];
}

function flatPouch(s: Stage, which: 'front' | 'back') {
  // Redraws once the real artwork arrives, so the key says which version it holds.
  const real = which === 'front' ? !!s.assets.packFront.makhana : !!s.assets.packBack;
  return sprite(`turn-${which}-${real ? 'art' : 'draft'}`, PW * 0.9, PH * 0.9, (c) => {
    c.scale(0.9, 0.9);
    if (which === 'front') pouchFront(c, 'makhana', s.assets);
    else pouchBack(c, s.assets);
  });
}

/** Lotus stand under the hero pouch. */
function pedestal(s: Stage, a: number) {
  const { c, P } = s;
  const h = heroPouch(P);
  faded(c, a, () =>
    stamp(
      c,
      'pedestal',
      { l: 330, r: 330, t: 14, b: 66 },
      h.x,
      h.y + h.h / 2 + 2,
      P ? 0.92 : 1,
      (q) => {
        for (let i = -9; i <= 9; i++)
          leaf(q, i * 31, 18, 40, 13, Math.PI / 2, i % 2 ? M.sindoorL : M.haldiL, 1.8);
        rr(q, -310, -6, 620, 28, 13);
        contour(q, M.haldi, 7, M.haldiP);
        for (let i = -10; i <= 10; i++) flower(q, i * 28, 8, 9, M.white, M.sindoor, 8, 1);
      },
    ),
  );
}

/** Bamboo pen with the tip at the origin. */
function kalam(c: Ctx, x: number, y: number) {
  at(c, x, y, 1.6, 0.6, () =>
    stamp(c, 'kalam', { l: 24, r: 24, t: 214, b: 6 }, 0, 0, 1, (q) => {
      rr(q, -11, -206, 22, 170, 5);
      contour(q, M.earthL, 4);
      for (const v of [-168, -120, -74]) line(q, -11, v, 11, v, M.ink, 3);
      poly(q, [
        [-10, -38],
        [10, -38],
        [0, 0],
      ]);
      inked(q, M.ink, 2);
      line(q, -9, -44, 9, -44, M.sindoor, 5);
    }),
  );
}

/** Neel shelf wall of the Kadma store. */
export function storeWall(s: Stage) {
  const { c, W, H, P } = s;
  still(c, `store${W}`, 0, 0, W, H, (q) => {
    trellis(q, W, 0, H, M.neelD, M.neelL, P ? 96 : 116);
    const top = P ? 86 : 70;
    frieze(q, W, top, 38, 0);
    // Mango leaves and marigolds along the top.
    for (let i = 0, x = 20; x < W; x += 40, i++) {
      leaf(q, x, top + 38, 38, 10, Math.PI / 2, i % 2 ? M.dhaan : M.dhaanL, 1.6);
      flower(q, x + 20, top + 44, 11, i % 2 ? M.haldi : M.sindoorL, M.haldiL, 9, 1.1);
    }
    for (const y of shelfLines(P)) {
      for (const x of P ? [36, 684] : [52, 1548]) {
        q.beginPath();
        q.moveTo(x - 9, y + 20);
        q.lineTo(x + 9, y + 20);
        q.quadraticCurveTo(x + 7, y + 50, x, y + 62);
        q.quadraticCurveTo(x - 7, y + 50, x - 9, y + 20);
        contour(q, M.earth, 4);
      }
      rr(q, -20, y, W + 40, 24, 4);
      contour(q, M.earthL, 6);
      inside(q, () => {
        hatch(q, -20, y, W + 40, 24, 14, M.ink, 1);
        for (let x = 10; x < W; x += 58) flower(q, x, y + 12, 9, M.sindoorL, M.haldiL, 8, 1);
      });
    }
  });
}

/** Pouch on a shelf: the real artwork, or its ink drawing while a scene is still being drawn. */
export function shelfPouch(
  c: Ctx,
  s: Stage,
  slug: PublicProductSlug,
  x: number,
  y: number,
  h: number,
  rot = 0,
) {
  const kind = isBare() ? 'ink' : s.assets.packFront[slug] ? 'art' : 'draft';
  const im = sprite(`shelf-${slug}-${kind}`, PW * 0.36, PH * 0.36, (q) => {
    q.scale(0.36, 0.36);
    pouchFront(q, slug, kind === 'art' ? s.assets : EMPTY_ASSETS);
  });
  const w = (h * PW) / PH;
  c.save();
  c.translate(x, y);
  if (rot) c.rotate(rot);
  c.drawImage(im, -w / 2, -h / 2, w, h);
  c.restore();
}

export function drawPouch(s: Stage) {
  const { c, f, P } = s;
  const hero = heroPouch(P);
  night(s, P ? 600 : 640);
  if (f <= 599) {
    pedestal(s, ease(f, 587, 594));
    // The pen runs the whole border; at 599 the last corner closes.
    const t = clamp((f - 587) / 12);
    placePouch(c, hero.x, hero.y, hero.h, 0, () => {
      pouchFront(c, 'makhana', s.assets, { border: t });
      if (t > 0 && t < 1) {
        const p = kalamAt(t);
        halo(c, p.x, p.y, 74, 0.9);
        kalam(c, p.x, p.y);
      }
    });
    s.mark?.('pouch', hero.x, hero.y, 'subject');
    return;
  }
  if (f <= 689) {
    pedestal(s, 1);
    const deg = turnDeg(f);
    if (deg === 0) {
      placePouch(c, hero.x, hero.y, hero.h, 0, () => pouchFront(c, 'makhana', s.assets));
    } else if (deg === 180) {
      placePouch(c, hero.x, hero.y, hero.h, 0, () => pouchBack(c, s.assets));
    } else {
      const a = flatPouch(s, 'front');
      pouchTurn(c, hero.x, hero.y, hero.h, deg, a, flatPouch(s, 'back'), {
        w: a.width,
        h: a.height,
      });
    }
    const w = (hero.h * PW) / PH;
    s.mark?.(
      'pouch-edge',
      hero.x + (w / 2) * Math.abs(Math.cos((deg * Math.PI) / 180)),
      hero.y,
      f === 600 || f === 645 ? 'hold' : 'subject',
    );
    return;
  }
  // The hero steps back on to the shelf; the other six are drawn beside it, nearest first.
  faded(c, ease(f, 690, 700), () => storeWall(s));
  pedestal(s, 1 - ease(f, 689, 697));
  const t = glide(f, 689, 707);
  const spots = shelfSpots(P);
  SHELF.forEach((slug, i) => {
    if (i === 3) return;
    const p = spots[i] as { x: number; y: number; h: number };
    const late = Math.abs(i - 3) * 1.6;
    const ink = ease(f, 691 + late, 695 + late);
    if (ink <= 0) return;
    const slide = Math.sign(i - 3) * 46 * (1 - ease(f, 691 + late, 700 + late));
    faded(c, ink, () =>
      bloomed(c, ease(f, 695 + late, 701 + late), () =>
        shelfPouch(c, s, slug, p.x - slide, p.y, p.h),
      ),
    );
    if (i === 0) s.mark?.('pouch-outer', p.x - slide, p.y, 'background');
  });
  const p = spots[3] as { x: number; y: number; h: number };
  const h = lerp(hero.h, p.h, t);
  const x = lerp(hero.x, p.x, t);
  const y = lerp(hero.y, p.y, t);
  if (t < 0.55) placePouch(c, x, y, h, 0, () => pouchFront(c, 'makhana', s.assets));
  else shelfPouch(c, s, 'makhana', x, y, h);
  s.mark?.('pouch', x, y, 'subject');
}
