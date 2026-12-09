/**
 * The desktop starting up when the page opens, the way a computer brings back its last session: the dock rises,
 * the home windows open out of it one after another (the call first), the icons come up, and the sticky note drops
 * onto the desktop. Narrower, where the icons sit above the windows, the icons come up first and the windows rise
 * into place under them. All of it settles in under a second.
 *
 * The parts are hidden before the page is first drawn: a small script at the top of the hero sets `data-booting`
 * on it, and each part fades out under it (`in-data-booting:opacity-0`). It leaves the attribute off for the back
 * button and reduced motion, and takes it away itself after a few seconds, so the desktop still shows if this
 * never runs. Here every part starts out at its first frame, then the attribute goes.
 *
 * Only the windows on the desktop open: one left in the dock stays there. A scroll, a click or a key press
 * finishes the start-up at once, so nobody waits for it, and a page that opens scrolled away from the hero skips it.
 */
import { type Box, HOME_WINDOWS } from './desktop-layout';
import { flight, type Flight } from './window-motion';
import { boxOf, type Motion } from './window-play';

/** What the start-up needs from the browser, passed in so tests can stand in for it. */
export type BootDeps = Readonly<{
  /** Whether the desktop is side by side, where the windows open out of the dock. */
  wide: boolean;
  motion: Motion;
  /** Whether the hero is on screen as the page opens. */
  onScreen: boolean;
}>;

/**
 * When each part starts, in milliseconds from the dock, side by side: the first window, then the gap between
 * windows (a short stagger, as a list gets), the icons and the gap between them, and the note, which lands as the
 * windows settle. A window takes twice the base time, to be seen coming out of the dock.
 */
export const BOOT_AT = { window: 120, windowGap: 70, icon: 380, iconGap: 30, note: 560, windowTimes: 2 } as const;
/** Narrower, top to bottom: the icons first, then the windows under them, rising a short way in less time. */
export const BOOT_AT_NARROW = { window: 300, windowGap: 70, icon: 120, iconGap: 30, note: 560, windowTimes: 1.5 };
/** How far the dock and the icons rise as they come in, and how far the note drops, in pixels. */
const RISE_PX = 24;
const ICON_RISE_PX = 8;
const NOTE_DROP_PX = 24;
/** How wide a window is as it leaves the dock, in pixels: about a dock button. */
const FROM_DOCK_PX = 64;
/** Narrower, where the dock is far below, a window rises into place instead, from a little smaller. */
const RISING: Flight = { translate: '0px 16px', scale: '0.96 0.96' };
/** How crooked the note is as it falls, before it settles at its own tilt. */
const NOTE_FALL_TILT = '-12deg';

/** Where a window drawn at `box` starts from: a dock button wide, at the top middle of the dock, in its own shape. */
export function fromDock(box: Box, dock: Box): Flight {
  const width = FROM_DOCK_PX;
  const height = (box.height / box.width) * width;
  const start = { left: dock.left + dock.width / 2 - width / 2, top: dock.top, width, height };
  return flight(box, start);
}

/** Plays the start-up on the hero `root`, if the page is starting with it. */
export function playBoot(root: HTMLElement, deps: BootDeps): void {
  if (!root.hasAttribute('data-booting')) return;
  const { motion } = deps;
  if (!motion || !deps.onScreen) {
    root.removeAttribute('data-booting');
    return;
  }

  const dock = root.querySelector<HTMLElement>('[data-dock-row]');
  const windows = HOME_WINDOWS.flatMap((id) => {
    const element = root.querySelector<HTMLElement>(`[data-home="${id}"]`);
    // Side by side, a window in the dock waits there; narrower, every window shows.
    return element && !(deps.wide && element.hasAttribute('data-away')) ? [element] : [];
  });
  const icons = [...root.querySelectorAll<HTMLElement>('[data-boot="icon"]')];
  const note = root.querySelector<HTMLElement>('[data-boot="note"]');
  const dockBox = dock ? boxOf(dock) : null;
  const at = deps.wide ? BOOT_AT : BOOT_AT_NARROW;

  const animations: Animation[] = [];
  const start = (element: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
    // Held at its first frame until its turn, so nothing shows early once the attribute goes.
    animations.push(element.animate(keyframes, { fill: 'backwards', ...options }));
  };

  if (dock) {
    start(dock, [{ translate: `0px ${RISE_PX}px`, opacity: 0 }, { translate: '0px 0px', opacity: 1 }], {
      duration: motion.base,
      easing: motion.out,
    });
  }
  windows.forEach((element, order) => {
    const from = deps.wide && dockBox ? fromDock(boxOf(element), dockBox) : RISING;
    start(
      element,
      [
        { ...from, opacity: 0, transformOrigin: 'top left' },
        // Solid well before it lands, so a window is never seen through for long.
        { opacity: 1, offset: 0.4 },
        { translate: '0px 0px', scale: '1 1', opacity: 1, transformOrigin: 'top left' },
      ],
      { duration: motion.base * at.windowTimes, easing: motion.out, delay: at.window + order * at.windowGap },
    );
  });
  icons.forEach((element, order) => {
    start(element, [{ translate: `0px ${ICON_RISE_PX}px`, opacity: 0 }, { translate: '0px 0px', opacity: 1 }], {
      duration: motion.base,
      easing: motion.out,
      delay: at.icon + order * at.iconGap,
    });
  });
  if (note) {
    // It lands at the tilt it's drawn with.
    const tilt = getComputedStyle(note).rotate || '0deg';
    start(
      note,
      [
        { translate: `0px -${NOTE_DROP_PX}px`, scale: '1.08 1.08', rotate: NOTE_FALL_TILT, opacity: 0 },
        { opacity: 1, offset: 0.3 },
        { translate: '0px 0px', scale: '1 1', rotate: tilt, opacity: 1 },
      ],
      { duration: motion.base * 1.5, easing: motion.spring, delay: at.note },
    );
  }
  root.removeAttribute('data-booting');

  // Anything the visitor does finishes it straight away.
  const stop = new AbortController();
  const finish = () => {
    stop.abort();
    for (const animation of animations) animation.finish();
  };
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const) {
    window.addEventListener(type, finish, { passive: true, signal: stop.signal });
  }
  void Promise.all(animations.map((animation) => animation.finished)).then(
    () => stop.abort(),
    () => stop.abort(),
  );
}
