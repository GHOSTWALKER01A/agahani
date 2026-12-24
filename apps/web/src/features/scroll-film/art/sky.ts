/** Where the sun sits: the phone dive ends in it and the first field begins with it. */
import type { Stage } from './lib';

export function sunAt(s: Pick<Stage, 'P'>) {
  return s.P ? { x: 192, y: 296, r: 56 } : { x: 640, y: 292, r: 62 };
}
