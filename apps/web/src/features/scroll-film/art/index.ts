import { type Ctx, type FilmAssets, type Stage, EMPTY_ASSETS, FRAME_SIZE, prepare } from './lib';
import { drawTap } from './ch0-tap';
import { drawFields } from './ch1-fields';
import { drawCollect } from './ch2-collect';
import { drawMill } from './ch3-mill';
import { drawLab } from './ch4-lab';
import { drawPour } from './ch5-pour';
import { drawPouch } from './ch6-pouch';
import { drawDoor } from './ch7-door';

export type Shape = keyof typeof FRAME_SIZE;

/** Paints one film frame into a 1600x900 or 720x1280 space. Same frame in, same picture out. */
export function drawFrame(
  c: Ctx,
  frame: number,
  shape: Shape,
  assets: FilmAssets = EMPTY_ASSETS,
  mark?: Stage['mark'],
) {
  const { W, H } = FRAME_SIZE[shape];
  const s: Stage = { c, W, H, P: shape === 'portrait', f: frame, assets, mark };
  c.save();
  c.beginPath();
  c.rect(0, 0, W, H);
  c.clip();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  if (frame <= 71) drawTap(s);
  else if (frame <= 203) drawFields(s);
  else if (frame <= 287) drawCollect(s);
  else if (frame <= 419) drawMill(s);
  else if (frame <= 515) drawLab(s);
  else if (frame <= 587) drawPour(s);
  else if (frame <= 707) drawPouch(s);
  else drawDoor(s);
  c.restore();
}

/** Frames that between them use every large still picture of the film, in order. */
export const SCENE_FRAMES = [
  0, 48, 70, 84, 96, 103, 124, 148, 170, 194, 203, 222, 246, 253, 262, 278, 285, 292, 317, 319, 321,
  325, 330, 335, 340, 347, 352, 404, 416, 424, 430, 442, 482, 497, 503, 560, 602, 692, 694, 696,
  698, 700, 702, 709, 712, 721, 723, 752, 768,
] as const;

/** Gets one more still picture of `frame` ready. Returns true when that frame needs no more. */
export function warmFrame(c: Ctx, frame: number, shape: Shape, assets: FilmAssets): boolean {
  return prepare(() => drawFrame(c, frame, shape, assets));
}

export { EMPTY_ASSETS, FRAME_SIZE, clearSprites } from './lib';
export type { FilmAssets } from './lib';
