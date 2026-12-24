/** The deep neel ground of the pour and pouch chapters. */
import { type Stage, faded, mod, rnd } from './lib';
import { M, seed, still, surya, trellis } from './mithila';
import { foot } from './scenery';

/** `fall` is how far the view has travelled down with the grain; loose seeds drift past to show it. */
export function night(s: Stage, fall = 0) {
  const { c, W, H, P, f } = s;
  still(c, `night${W}`, 0, 0, W, H, (q) => trellis(q, W, 0, H, M.neelD, M.neelL, P ? 96 : 116));
  if (!P) surya(c, 172, 206, 54, f * 0.004);
  faded(c, 0.5, () => {
    for (let i = 0; i < 26; i++) {
      const near = 0.35 + rnd(i, 21) * 0.65;
      const y = mod(rnd(i, 22) * H * 1.2 - fall * near, H * 1.2) - H * 0.1;
      seed(c, rnd(i, 23) * W, y, i % 2 ? 1 : 0);
    }
  });
  foot(s, 'night', 0, M.neelD, M.neel);
}
