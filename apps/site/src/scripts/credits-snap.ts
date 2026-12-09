/**
 * Takes the page the rest of the way onto the rolling team credits. They only roll once they're in full view
 * (`lib/full-view.ts`), so someone who scrolls down and stops partway in is glided there, slowly, until their bottom,
 * couch and all, meets the bottom of the screen; then they start. The presidents' concert uses the same glide to
 * bring them into full view before it starts (`bringIntoFullView`).
 *
 * Only where the credits roll (not the phones' contact sheet), only once a scroll down has properly stopped (not a
 * pause between flicks of the wheel), and only once their top has come up into the screen far enough to say they're
 * wanted, so someone just passing the heading isn't pulled in. It helps every time someone stops partway in on the
 * way down, and never after a scroll up, so someone heading back up is left to go. With reduced motion the credits
 * don't roll, so it never helps then; and it keeps still while the concert is on.
 */
import { distanceToFullView, isThere } from '../lib/full-view';
import { CONCERT_END, CONCERT_START } from './credits-events';
import { glideTo } from './smooth-scroll';

/** How long the page has to be still after a scroll down before it helps, in milliseconds. */
const REST_MS = 350;
/**
 * How far down the screen the section's top can be and still be helped the rest of the way, as a share of it: low
 * enough to catch anyone partway in, high enough to leave someone who has only just seen the heading come up.
 */
const REACH = 0.7;
/** How long the help's glide takes, in seconds: slower than a link's, so it reads as being eased in, not pulled. */
const HELP_GLIDE_S = 1.6;

/** Glides the page until `section` is in full view, then calls `onThere` (straight away if it already is). */
export function bringIntoFullView(section: HTMLElement, onThere: () => void): void {
  const distance = distanceToFullView(section);
  if (isThere(distance)) {
    onThere();
    return;
  }
  glideTo(window.scrollY + distance, { onArrive: onThere });
}

/**
 * Starts helping the page onto `credits` (the `team-credits` element, holding the `section`). Returns a way to
 * stop.
 */
export function helpOntoCredits(credits: HTMLElement): () => void {
  const found = credits.querySelector<HTMLElement>('section');
  if (!found) throw new Error('The team credits have no section to scroll to.');
  const section: HTMLElement = found;
  let lastY = window.scrollY;
  let rest: number | undefined;
  let showOn = false;
  const stop = new AbortController();
  const { signal } = stop;
  credits.addEventListener(CONCERT_START, () => (showOn = true), { signal });
  credits.addEventListener(CONCERT_END, () => (showOn = false), { signal });

  window.addEventListener(
    'scroll',
    () => {
      const y = window.scrollY;
      const down = y > lastY;
      lastY = y;
      window.clearTimeout(rest);
      if (down) rest = window.setTimeout(help, REST_MS);
    },
    { passive: true, signal },
  );

  function help(): void {
    if (showOn || !credits.hasAttribute('data-rolling')) return;
    if (section.getBoundingClientRect().top > window.innerHeight * REACH) return;
    // Only ever on down, the way they were going; never back up.
    const distance = distanceToFullView(section);
    if (distance <= 0 || isThere(distance)) return;
    glideTo(window.scrollY + distance, { seconds: HELP_GLIDE_S });
  }

  return () => {
    stop.abort();
    window.clearTimeout(rest);
  };
}
