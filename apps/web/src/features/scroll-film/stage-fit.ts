/**
 * Fitting the picture to the screen. The stage is as tall as a phone's screen gets once the browser
 * bars slide away; the picture fills the part that can be seen now, and grows as the bars leave.
 */
export interface Fit {
  /** Screen pixels per frame unit. */
  k: number;
  left: number;
  top: number;
}

/** Covers a `w` by `h` area with a `W` by `H` picture, centred. */
export function fitPicture(w: number, h: number, W: number, H: number): Fit {
  const k = Math.max(w / W, h / H);
  return { k, left: (w - W * k) / 2, top: (h - H * k) / 2 };
}

/** Phone held sideways: the rail above the picture, and the narrowest cloth beside it. */
export const SIDEWAYS = { rail: 40, cloth: 236 } as const;

/**
 * A short, wide screen would crop a covering picture to a strip, so the whole of it sits against the
 * right edge, between the rail and `foot`, and the cards take the space on the left.
 */
export function fitBeside(w: number, h: number, W: number, H: number, foot: number): Fit {
  const room = h - SIDEWAYS.rail - foot;
  const k = Math.min((w - SIDEWAYS.cloth) / W, room / H);
  return { k, left: w - W * k, top: SIDEWAYS.rail + (room - H * k) / 2 };
}

/**
 * Height of the stage on screen now. Android reports the bars leaving through the visual viewport
 * first and the window only when the finger lifts; an open keyboard shrinks the visual viewport
 * alone. The larger of the two is right in both cases.
 */
export function visibleHeight(stage: number, inner: number, visual = 0): number {
  return Math.min(stage, Math.max(inner, visual));
}

/** The glide from `now` to `to` after `ms` more, ending exactly on it. As quick on a slow phone. */
export function easeHeight(now: number, to: number, ms: number): number {
  const next = to - (to - now) * Math.exp(-ms / 75);
  return Math.abs(to - next) < 0.5 ? to : next;
}
