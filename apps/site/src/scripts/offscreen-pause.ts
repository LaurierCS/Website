/**
 * Pauses the animations of everything marked `data-pause-offscreen` while it is off screen (see
 * `lib/offscreen-pause.ts`), like the sections' doodles and the crew-cam's room. A browser without
 * `IntersectionObserver` just keeps them running.
 */
import { pauseOffScreen, watchIntersections } from '../lib/offscreen-pause';

if ('IntersectionObserver' in window) {
  const watch = watchIntersections();
  for (const element of document.querySelectorAll('[data-pause-offscreen]')) pauseOffScreen(element, watch);
}
