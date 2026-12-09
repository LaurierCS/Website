/**
 * Plays a desktop window's move (`lib/window-motion.ts`) on the page, with the Web Animations API. The timings
 * come from the design's motion tokens, read once from the page; with reduced motion asked for there are none, and
 * every move lands straight away.
 */
import { type Flight, STAY } from './window-motion';

/** The design's motion tokens, or null when the visitor asked for reduced motion. */
export type Motion = Readonly<{ base: number; fast: number; spring: string; out: string }> | null;

type Move = Readonly<{
  from?: Flight;
  to?: Flight;
  /** Fades the window in as it moves, or out. */
  fade?: 'in' | 'out';
  /** The spring overshoots a little, for a window arriving; `out` settles, for one leaving or sliding. */
  feel: 'spring' | 'out';
  speed: 'base' | 'fast';
}>;

// Each element's latest move, so a new one can take over from it.
const playing = new WeakMap<HTMLElement, Animation>();

/**
 * Lets go of `element`'s last move, like the held last frame of one that faded out, so it is drawn (and measured)
 * where it rests again. Call it before measuring a window that may have shrunk away, or the box read is the
 * shrunken one, in the dock.
 */
export function release(element: HTMLElement): void {
  playing.get(element)?.cancel();
  playing.delete(element);
}

/**
 * Moves `element` from one transform to another, growing from its top left corner; resolves once it has. A move
 * that fades out holds its last frame until the element's next move (or `release`), so a window that has shrunk
 * away can't flash back into view before whoever called this has hidden it.
 */
export function play(element: HTMLElement, move: Move, motion: Motion): Promise<void> {
  release(element);
  if (!motion || typeof element.animate !== 'function') return Promise.resolve();
  const { from = STAY, to = STAY, fade } = move;
  const keyframes: Keyframe[] = [
    { translate: from.translate, scale: from.scale, transformOrigin: 'top left' },
    { translate: to.translate, scale: to.scale, transformOrigin: 'top left' },
  ];
  if (fade === 'in') Object.assign(keyframes[0] ?? {}, { opacity: 0.3 });
  if (fade === 'out') Object.assign(keyframes[1] ?? {}, { opacity: 0 });
  const animation = element.animate(keyframes, {
    duration: motion[move.speed],
    easing: motion[move.feel],
    fill: fade === 'out' ? 'forwards' : 'none',
  });
  playing.set(element, animation);
  return animation.finished.then(
    () => undefined,
    () => undefined,
  );
}

/** The box `element` is drawn in, as a plain object. */
export function boxOf(element: Element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}
