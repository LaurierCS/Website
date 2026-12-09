/**
 * How much of the hero lies under the desktop: the dock and the room around it. Kept on the hero as
 * `--desk-below`, so Photos and Slides, which open over the whole hero, can stop where the desktop's windows stop
 * and never cover the dock.
 */
export function measureDeskBelow(hero: HTMLElement, desktop: HTMLElement): void {
  const below = hero.getBoundingClientRect().bottom - desktop.getBoundingClientRect().bottom;
  hero.style.setProperty('--desk-below', `${Math.max(0, below)}px`);
}
