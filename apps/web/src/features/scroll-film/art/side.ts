/** The painted cloth beside the whole picture on a phone held sideways, where the cards sit. */
import { type Ctx, clamp, ease, faded, line } from './lib';
import { M, frieze, underField } from './mithila';

/** Cloth of each scene, in the colours of the band under the upright picture. */
const CLOTH: { at: number; base: string; motif: string }[] = [
  { at: 0, base: M.neelD, motif: M.neel },
  { at: 72, base: M.dhaan, motif: M.dhaanL },
  { at: 103, base: M.sindoor, motif: M.sindoorL },
  { at: 148, base: M.neelD, motif: M.sindoorL },
  { at: 290, base: M.sindoor, motif: M.haldi },
  { at: 352, base: M.neelD, motif: M.neel },
  { at: 416, base: M.dhaan, motif: M.dhaanL },
  { at: 508, base: M.neelD, motif: M.neel },
  { at: 716, base: M.neelD, motif: M.sindoorL },
];
const FADE = 4;

function clothAt(f: number) {
  let i = CLOTH.length - 1;
  while (i > 0 && f < (CLOTH[i] as { at: number }).at - FADE) i--;
  const { at } = CLOTH[i] as { at: number };
  return { i, t: i ? ease(f, at - FADE, at + FADE) : 1 };
}

/** Changes only when the cloth does, so it is not repainted on every frame. */
export function clothKey(f: number): string {
  const { i, t } = clothAt(f);
  return `${i}:${t.toFixed(3)}`;
}

/** Fills a `w` by `h` screen, with a border down the picture's near edge at `x`. */
export function drawCloth(c: Ctx, w: number, h: number, x: number, f: number) {
  const { i, t } = clothAt(f);
  const lay = (n: number) => {
    const { base, motif } = CLOTH[clamp(n, 0, CLOTH.length - 1)] as (typeof CLOTH)[number];
    const k = 0.52;
    c.save();
    c.scale(k, k);
    underField(c, w / k, 0, h / k, 0, base, motif);
    c.restore();
  };
  if (t < 1) lay(i - 1);
  faded(c, t, () => lay(i));
  c.save();
  c.translate(x, 0);
  c.rotate(Math.PI / 2);
  frieze(c, h, 0, 18, 0);
  c.restore();
  line(c, x, 0, x, h, M.ink, 2);
}
