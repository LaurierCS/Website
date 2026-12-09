/**
 * Runs the desktop: its windows and dock (`lib/window-stage.ts`) and moving the home windows around
 * (`lib/desktop-arrange.ts`), sharing the desktop kept on the device. Side by side is the `desk:` breakpoint, where
 * windows open over the desktop and can be moved; the move timings are the design's motion tokens. Once the
 * desktop is laid out as it was left, it starts up (`lib/desktop-boot.ts`).
 */
import { measureDeskBelow } from '../lib/desk-below';
import { wireArrange } from '../lib/desktop-arrange';
import { playBoot } from '../lib/desktop-boot';
import { desktopStore } from '../lib/desktop-store';
import { requiredElement } from '../lib/dom';
import type { Motion } from '../lib/window-play';
import { wireWindows } from '../lib/window-stage';

const SIDE_BY_SIDE = window.matchMedia('(min-width: 75rem)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

const root = requiredElement<HTMLElement>(document, '[data-desktop-windows]');
const tokens = getComputedStyle(document.documentElement);
const ms = (name: string) => Number.parseFloat(tokens.getPropertyValue(name)) || 0;
const MOTION = {
  base: ms('--dur-base'),
  fast: ms('--dur-fast'),
  spring: tokens.getPropertyValue('--ease-spring').trim() || 'ease-out',
  out: tokens.getPropertyValue('--ease-out').trim() || 'ease-out',
};
const motion = (): Motion => (REDUCED.matches ? null : MOTION);

// Storage can be turned off or full; the desktop still works, it just isn't kept.
const store = desktopStore({
  read: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  write: (key, text) => {
    try {
      localStorage.setItem(key, text);
    } catch {
      // Nothing to do: next time the desktop starts as it first looks.
    }
  },
});

const wide = () => SIDE_BY_SIDE.matches;
const onWideChange = (listener: () => void) => SIDE_BY_SIDE.addEventListener('change', listener);

const layout = requiredElement<HTMLElement>(root, '[data-layout]');
// The desktop's height changes as the call stands up or lies down and as the screen resizes.
const below = new ResizeObserver(() => measureDeskBelow(root, layout));
below.observe(root);
below.observe(layout);

// A new width, a frame later: by then the windows' insides (the crew-cam, the chat) have resized to it as well.
const onResize = (listener: () => void) => {
  let width = 0;
  new ResizeObserver(([entry]) => {
    const now = entry?.contentRect.width ?? 0;
    if (now === width) return;
    width = now;
    requestAnimationFrame(listener);
  }).observe(layout);
};

wireArrange(layout, { wide, onWideChange, onResize, store, motion });
wireWindows(root, { wide, onWideChange, store, motion });

const { top, bottom } = root.getBoundingClientRect();
playBoot(root, { wide: wide(), motion: motion(), onScreen: bottom > 0 && top < window.innerHeight });
