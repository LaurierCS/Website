/**
 * Pauses the animations inside an element while it is off screen, and plays them again as it comes back, so
 * decorations nobody can see don't keep the browser painting every frame. Only animations that run on the clock
 * are paused: ones tied to the scroll do no work until it moves. Only the animations it paused are played again,
 * so one that had finished, or that something else had paused, stays as it was.
 */

/** Calls `onChange` each time `element` comes on screen or goes off it, and once as it starts watching. */
export type Watch = (element: Element, onChange: (onScreen: boolean) => void) => void;

export function pauseOffScreen(element: Element, watch: Watch, clock: AnimationTimeline = document.timeline): void {
  let paused: Animation[] = [];
  watch(element, (onScreen) => {
    if (onScreen) {
      for (const animation of paused) if (animation.playState === 'paused') animation.play();
      paused = [];
      return;
    }
    paused = element
      .getAnimations({ subtree: true })
      .filter((animation) => animation.playState === 'running' && animation.timeline === clock);
    for (const animation of paused) animation.pause();
  });
}

/**
 * A `Watch` through one `IntersectionObserver` for every element, counting an element as on screen a little before
 * it scrolls in (`margin`), so its animations are already moving when it appears.
 */
export function watchIntersections(margin = '200px'): Watch {
  const listeners = new Map<Element, (onScreen: boolean) => void>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) listeners.get(entry.target)?.(entry.isIntersecting);
    },
    { rootMargin: margin },
  );
  return (element, onChange) => {
    listeners.set(element, onChange);
    observer.observe(element);
  };
}
