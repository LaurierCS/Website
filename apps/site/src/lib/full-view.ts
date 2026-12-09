/**
 * Whether a section is in full view: the whole of it on screen, from what's in it just under the sticky header
 * down to its bottom, anything hanging out of it (like the couch beside the team credits) included. The team
 * credits only roll then, and the page glides them there (`scripts/credits-snap.ts`).
 */

/** How far off (in pixels) the page can be and still count as showing a section in full: past rounding. */
const SLACK_PX = 2;

/**
 * How far the page has to scroll (down is positive) to show `section` in full: its bottom, and anything hanging
 * out of it, at the bottom of the screen. Its empty space at the top may go under the header, but never what's in
 * it, so on a screen too short for all of it, it's the top that shows.
 */
export function distanceToFullView(section: HTMLElement): number {
  const box = section.getBoundingClientRect();
  const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
  const bottom = box.top + Math.max(box.height, section.scrollHeight);
  const content = box.top + (parseFloat(getComputedStyle(section).paddingTop) || 0);
  return Math.min(bottom - window.innerHeight, content - header);
}

/**
 * Whether `section` is in full view: there's no further down to go to see it all. Scrolled on past that, to the
 * very bottom of the page, it still is, as long as it's on screen.
 */
export function isInFullView(section: HTMLElement): boolean {
  const box = section.getBoundingClientRect();
  const onScreen = box.bottom > 0 && box.top < window.innerHeight;
  return onScreen && distanceToFullView(section) <= SLACK_PX;
}

/** Whether `distance` (from `distanceToFullView`) is close enough to nothing to count as there. */
export function isThere(distance: number): boolean {
  return Math.abs(distance) <= SLACK_PX;
}
