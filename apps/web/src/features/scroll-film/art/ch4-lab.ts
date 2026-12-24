/**
 * Chapter 4, frames 420-515: the lab takes its colour, four reports are read, one batch is held back
 * and replaced, and three samples are lifted into the night.
 */
import { type Stage, at, ease, faded, glide, group, seg } from './lib';
import { M } from './mithila';
import {
  FULL,
  SAMPLE,
  THREE,
  TUBE,
  glove,
  labScene,
  slot,
  spoonPass,
  tube,
  tubePose,
} from './bench';
import { katoriSpots } from './ch3-mill';
import { night } from './night';

const RISE = 104;

export function drawLab(s: Stage) {
  const { c, W, H, f, P } = s;
  c.fillStyle = M.paper;
  c.fillRect(0, 0, W, H);
  if (f < 515) labScene(s);
  if (f <= 438) spoonPass(s, katoriSpots(P)[3] as { x: number; y: number });

  const p = slot(SAMPLE, P);
  if (f >= 481 && f <= 500) {
    // The makhana batch that failed turns red and leaves; the re-tested one takes its place.
    const red = ease(f, 480, 484);
    const up = glide(f, 484.5, 494, 0.12);
    const gone = 1 - ease(f, 489, 494);
    const inn = glide(f, 488.5, 498, 0.12);
    const here = ease(f, 489, 493);
    const ok = ease(f, 495, 499);
    if (gone > 0)
      faded(c, gone, () => {
        const y = p.y - RISE * up;
        at(c, p.x, y, p.k, 0, () =>
          tube(c, 'makhana', FULL, {
            stopper: true,
            spoiled: red,
            tag: red > 0.5 ? M.sindoor : undefined,
          }),
        );
        if (f >= 483)
          faded(c, ease(f, 483, 486), () => glove(c, p.x, y - (TUBE.h / 2 + 26) * p.k, 0.86 * p.k));
        s.mark?.('makhana-tube', p.x, y, 'subject');
      });
    if (here > 0)
      faded(c, here, () => {
        const y = p.y - RISE * (1 - inn);
        at(c, p.x, y, p.k, 0, () =>
          tube(c, 'makhana', FULL, { stopper: true, tag: ok > 0.5 ? M.dhaan : undefined }),
        );
        faded(c, 1 - ease(f, 495, 498), () =>
          glove(c, p.x, y - (TUBE.h / 2 + 26) * p.k, 0.86 * p.k),
        );
        s.mark?.('makhana-second', p.x, y, 'subject');
      });
    return;
  }
  if (f <= 500) return;

  // Night spreads out from the rack behind the three samples.
  const t = seg(f, 501, 515);
  if (t >= 1) night(s);
  else {
    const reach = Math.hypot(W, H);
    const feather = reach * 0.3;
    const r = t * (reach * 0.86 + feather);
    group(
      s,
      1,
      (q) => night(q),
      (q) => {
        const g = q.createRadialGradient(p.x, p.y, Math.max(0, r - feather), p.x, p.y, r + 1);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        q.fillStyle = g;
        q.fillRect(0, 0, W, H);
      },
    );
  }
  THREE.forEach((slug, n) => {
    const q = tubePose(n, f, P);
    faded(c, ease(f, 500, 503) * (1 - ease(f, 510, 515)), () =>
      glove(c, q.x, q.y - (TUBE.h / 2 + 26) * q.k, 0.86 * q.k),
    );
    at(c, q.x, q.y, q.k, 0, () => tube(c, slug, FULL, { stopper: f < 513 }));
    s.mark?.(`tube-${slug}`, q.x, q.y, 'subject');
  });
}
