/**
 * Smooth scrolling on every page: the wheel and trackpad glide instead of stepping (Lenis), and a link to a section
 * of the same page (the header's Events or Team, "See what's on") scrolls there instead of jumping. It lands below
 * the sticky header, the address gets the section's #name like a normal link, and keyboard focus moves to the
 * section so Tab carries on from there. With reduced motion on, both stay the browser's own instant scroll. Other
 * scripts can send the page to a section, or anywhere, the same way (`glideTo`).
 *
 * A section that wants to be seen whole (`data-land="full-view"`, like the rolling team credits) is landed in full
 * view instead of at its top, both from a link and when the page is opened at it from another page, so the page
 * never stops at its top and then moves on.
 *
 * Anything else that moves the page mid-glide, like dragging the scroll bar, takes over from the glide.
 */
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { distanceToFullView } from '../lib/full-view';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * How the wheel glides: the share of the way left that's covered each frame. Lower is slower and softer; Lenis's
 * own default (0.1) felt close to normal scrolling.
 */
const WHEEL_GLIDE = 0.07;
/**
 * How long a link takes to scroll to its section: a short hop is quick, a long way takes longer, so it never rushes
 * down the page and stops dead. In seconds, plus seconds per pixel of distance, and the least and most it takes.
 */
const LINK_SCROLL = { base: 0.5, perPx: 0.0004, least: 0.8, most: 2 } as const;
/**
 * How far (in pixels) the page can be from where the glide put it before it counts as moved by something else:
 * past rounding, short of any real move.
 */
const OFF_GLIDE_PX = 2;
/** Speeds up gently and slows down well before it arrives. */
const easeInOutQuart = (t: number): number => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

/** How long scrolling `distance` pixels to a section takes, in seconds. */
function linkScrollSeconds(distance: number): number {
  return Math.min(LINK_SCROLL.most, Math.max(LINK_SCROLL.least, LINK_SCROLL.base + distance * LINK_SCROLL.perPx));
}

const lenis = new Lenis({
  autoRaf: true,
  lerp: WHEEL_GLIDE,
  // An open menu or poster hides the page's overflow; Lenis stops while it does, so the page behind stays put.
  autoToggle: true,
  // Lists that scroll on their own (like the ticket archive) keep scrolling themselves, not the page.
  allowNestedScroll: true,
});

// While Lenis glides it ignores every other scroll, so dragging the scroll bar mid-glide had the two fighting, the
// page jumping between the bar and the glide every frame. The page being somewhere the glide didn't put it means
// something else moved it: the glide stops where the page is and leaves it to them.
window.addEventListener(
  'scroll',
  () => {
    if (lenis.isScrolling !== 'smooth') return;
    if (Math.abs(lenis.actualScroll - lenis.animatedScroll) <= OFF_GLIDE_PX) return;
    lenis.scrollTo(lenis.actualScroll, { immediate: true, force: true });
  },
  { passive: true },
);

/** The section on this page a `#name` points at, if any. */
function sectionNamed(hash: string): HTMLElement | null {
  if (hash === '') return null;
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    // A hand-written href with a broken escape (`#%`) names no section.
    return null;
  }
}

/** The section a link points at, when it's on this page; null for any other link. */
function sectionOnThisPage(link: HTMLAnchorElement): HTMLElement | null {
  const url = new URL(link.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname) return null;
  return sectionNamed(url.hash);
}

const wantsFullView = (section: HTMLElement) => section.dataset.land === 'full-view';

/** Where going to `section` takes the page: its top, or for one that wants to be seen whole, all of it on screen. */
function landingFor(section: HTMLElement): HTMLElement | number {
  return wantsFullView(section) ? window.scrollY + distanceToFullView(section) : section;
}

document.addEventListener('click', (event) => {
  // A modified click (new tab, new window) or one a script already handled is left to the browser.
  const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  if (event.defaultPrevented || event.button !== 0 || modified) return;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href*="#"]') : null;
  const section = link ? sectionOnThisPage(link) : null;
  if (!link || !section) return;

  event.preventDefault();
  history.pushState(null, '', link.hash);
  glideTo(landingFor(section), {
    onArrive: () => {
      // Like a jump, the next Tab starts from the section. A section isn't focusable on its own, so it's made
      // focusable by script only (-1 keeps it out of the Tab order).
      if (!section.hasAttribute('tabindex')) section.setAttribute('tabindex', '-1');
      section.focus({ preventScroll: true });
    },
  });
});

/** How a glide goes: what runs once it's there, and how long it takes, if not as long as a link's would. */
export type Glide = Readonly<{ onArrive?: () => void; seconds?: number }>;

/**
 * Scrolls the page the way a link does, to `target`: a section (landing below the sticky header) or a scroll
 * position, in pixels. It glides (or goes straight there, with reduced motion), taking longer the further it is.
 */
export function glideTo(target: HTMLElement | number, { onArrive, seconds }: Glide = {}): void {
  const distance = typeof target === 'number' ? target - window.scrollY : target.getBoundingClientRect().top;
  whenRunning(() =>
    lenis.scrollTo(target, {
      immediate: reducedMotion.matches,
      duration: seconds ?? linkScrollSeconds(Math.abs(distance)),
      easing: easeInOutQuart,
      onComplete: onArrive,
    }),
  );
}

/**
 * A page opened at a section that wants to be seen whole (a link from another page's header to Team) goes straight
 * to showing all of it, once the page has its full height, rather than stopping at the section's top. Any other
 * section is left where the browser put it.
 */
export function landOpenedSection(): void {
  const section = sectionNamed(location.hash);
  if (!section || !wantsFullView(section)) return;
  whenRunning(() => lenis.scrollTo(landingFor(section), { immediate: true, force: true }));
}

if (document.readyState === 'complete') landOpenedSection();
else window.addEventListener('load', landOpenedSection, { once: true });

/**
 * Runs `scroll` now, or as soon as Lenis is running again. A link in a window (the phone menu, about.txt) is
 * followed as the window closes, while Lenis is still stopped for it; Lenis starts again a moment later, and
 * starting cancels any scroll already under way, so the scroll waits for it.
 */
function whenRunning(scroll: () => void): void {
  if (!lenis.isStopped) {
    scroll();
    return;
  }
  const stopWaiting = lenis.on('scroll', () => {
    if (lenis.isStopped) return;
    stopWaiting();
    scroll();
  });
}
