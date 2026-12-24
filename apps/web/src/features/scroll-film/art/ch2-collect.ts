/** Chapter 2, frames 204-287: the road register, then the map, then the mill from above. */
import { type Stage, ease, seg } from './lib';
import { M, painted } from './mithila';
import { drawPanel, truckOnScreen } from './panel';
import { drawMap } from './map';

export function drawCollect(s: Stage) {
  const { c, W, H, f } = s;
  c.fillStyle = M.paper;
  c.fillRect(0, 0, W, H);
  if (f < 259)
    painted(
      s,
      {
        ink: 1 - ease(f, 254, 259),
        bloom: 1 - seg(f, 247, 256),
        from: truckOnScreen(s, f),
      },
      drawPanel,
    );
  if (f > 255) drawMap(s);
}
