/**
 * The title-bar dots that work, shared by the desktop's windows (`DesktopWindow`) and a `CodeWindow` that can be
 * closed. Unlike the dots on windows that only look like apps, each shows what it does (an ×, a dash) all the
 * time, not only on hover, which a phone doesn't have. The button round each is big enough to hit
 * with a thumb.
 */

/** The button round a dot. */
export const DOT_BUTTON =
  'group/dot grid size-8 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-yellow';

/** The dot itself, which grows a little under the pointer; its colour is added beside it. */
export const DOT =
  'grid size-4 place-items-center rounded-full text-ink transition-[scale] duration-(--dur-fast) ease-(--ease-spring) group-hover/dot:scale-125 motion-reduce:transition-none';

/** A dot that does nothing, beside one that works, at the same size. */
export const STILL_DOT = 'size-4 rounded-full';

/** The mark drawn on a dot. */
export const DOT_ICON = 'size-2.5';

/** What each working dot draws, as an SVG path on a 24 by 24 grid. */
export const DOT_PATHS = {
  close: 'M6 6l12 12M18 6 6 18',
  minimize: 'M5 12h14',
} as const;
