/**
 * Chapter 5, frames 516-587: the tubes tip, the view travels down with the grain, and three pouches,
 * first drawn in ink, take their colour as they fill and seal.
 */
import type { PublicProductSlug } from '@agahani/shared';
import { type Stage, at, clamp, ease, faded, glide, lerp, seg } from './lib';
import { bloomed } from './mithila';
import { FULL, THREE, landing, tube, tubeMouth, tubePose } from './bench';
import { stream } from './grains';
import { night } from './night';
import { PH, placePouch, pouchFront } from './pouch';

/** Resting pose of the hero pouch, used by the 587/588 join and the turn. */
export function heroPouch(P: boolean) {
  return P ? { x: 360, y: 440, h: 716 } : { x: 800, y: 468, h: 704 };
}

const MACRO: Partial<Record<PublicProductSlug, { k: number; n: number }>> = {
  'katarni-rice': { k: 1.75, n: 110 },
  makhana: { k: 1.2, n: 44 },
  'tur-dal': { k: 1.7, n: 90 },
};
/** How far the view travels down, which is also how far below the frame the pouches start. */
const travel = (P: boolean) => (P ? 600 : 640);

export function drawPour(s: Stage) {
  const { c, f, P } = s;
  const fall = travel(P) * glide(f, 538, 568, 0.15);
  night(s, fall);

  const hero = heroPouch(P);
  const mid = P ? { y: 600, h: 244 } : { y: 526, h: 424 };
  const grow = glide(f, 569, 588, 0.1);
  const packY = mid.y + travel(P) - fall;
  const mouthY = packY - mid.h / 2 + mid.h * 0.05;

  // Grain: a trickle at 536, a dense stream by 553, stopped by 573.
  if (f >= 534 && f < 573) {
    const thick = ease(f, 538, 554);
    const stop = ease(f, 567, 573);
    THREE.forEach((slug, n) => {
      const m = tubeMouth(tubePose(n, f, P));
      const from = Math.max(m.y - fall + 4, -40);
      const front = Math.min(mouthY, from + 34 * (f - 534));
      const macro = MACRO[slug] as { k: number; n: number };
      faded(c, 1 - ease(f, 569, 573), () =>
        stream(c, slug, m.x, lerp(from, front, stop), front, lerp(12, P ? 50 : 86, thick), f, {
          n: Math.round(lerp(9, macro.n, thick) * (P ? 0.7 : 1) * (1 - stop * 0.6)),
          speed: 13,
          scale: macro.k * (P ? 0.72 : 1),
          spread: 0.25,
          seed: n,
        }),
      );
    });
  }

  if (f <= 568)
    THREE.forEach((slug, n) => {
      const p = tubePose(n, f, P);
      if (p.y - fall < -300) return;
      at(c, p.x, p.y - fall, p.k, p.tilt, () =>
        tube(c, slug, FULL * (1 - 0.94 * ease(f, 536, 562))),
      );
      const m = tubeMouth(p);
      s.mark?.(`mouth-${slug}`, m.x, m.y - fall, f > 540 ? 'background' : 'subject');
    });

  if (f < 546) return;
  const fill = 0.94 * ease(f, 556, 571);
  const state = {
    fill,
    lineArt: ease(f, 564, 573),
    art: ease(f, 568, 576),
    border: 0,
    stamp: seg(f, 578, 583),
    zip: seg(f, 573, 578),
    open: 1 - ease(f, 571, 574),
    air: f >= 555 && f < 570 ? f : undefined,
  };
  const out = ease(f, 572, 586);
  for (const n of [0, 2, 1]) {
    const slug = THREE[n] as PublicProductSlug;
    const lane = landing(n, P);
    const side = n - 1;
    const x = side ? lane + out * (P ? side * 80 : side < 0 ? -190 : 70) : lerp(lane, hero.x, grow);
    const y = side ? packY : lerp(packY, hero.y, grow);
    const h = side ? mid.h : lerp(mid.h, hero.h, grow);
    const a = clamp(ease(f, 546, 551)) * (side ? 1 - ease(f, 575, 584) : 1);
    faded(c, a, () =>
      placePouch(c, x, y, h, 0, () =>
        bloomed(c, ease(f, 551, 561), () => pouchFront(c, slug, s.assets, state)),
      ),
    );
    if (side) continue;
    s.mark?.('pouch', x, y, f < 569 ? 'background' : 'subject');
    if (f >= 569) s.mark?.('pouch-edge', x + (h * 640) / PH / 2, y, 'subject');
  }
}
