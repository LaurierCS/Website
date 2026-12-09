/**
 * The welcome notification a first visit gets on the desktop side by side: it slides in a moment after the page
 * opens, says what the desktop does, and goes by itself after a while or when closed. The device remembers when it
 * was shown, so it comes once, and again only after someone has been away a long while; a phone, with no windows
 * to drag, never gets it. `?welcome` on the page's address shows it anyway, without remembering it, to try it out.
 */
import { z } from 'zod';

/** The key the device keeps the time the welcome was last shown under. */
export const WELCOMED_KEY = 'lcs-welcomed';
/** How long after the page opens it slides in, and how long it stays. */
export const WELCOME_AFTER_MS = 1500;
export const WELCOME_STAYS_MS = 10000;
/** How long someone is away before it welcomes them again. */
export const WELCOME_AGAIN_MS = 30 * 24 * 60 * 60 * 1000;

export type WelcomeDeps = Readonly<{
  storage: Storage | null;
  /** Whether the desktop is side by side, where windows open and move. */
  wide: () => boolean;
  /** Runs `run` after `ms` milliseconds. */
  later: (run: () => void, ms: number) => void;
  /** The time now, in milliseconds. */
  now: () => number;
  /** Whether the address asks for it (`?welcome`): it shows whatever the device remembers, and changes nothing. */
  forced: boolean;
}>;

const ShownAtSchema = z.iso.datetime();

/**
 * Whether the device is due the welcome: never had it, or had it long enough ago. Storage that refuses to answer
 * counts as no, so it never nags. A device kept from before the time was remembered ("1") had it just now.
 */
function due(storage: Storage | null, now: number): boolean {
  try {
    if (storage === null) return false;
    const saved = storage.getItem(WELCOMED_KEY);
    if (saved === null) return true;
    const shownAt = ShownAtSchema.safeParse(saved);
    if (!shownAt.success) {
      storage.setItem(WELCOMED_KEY, new Date(now).toISOString());
      return false;
    }
    return now - Date.parse(shownAt.data) >= WELCOME_AGAIN_MS;
  } catch {
    return false;
  }
}

/** Wires up the notification `root`: its `data-shown` slides it in, and `[data-welcome-close]` dismisses it. */
export function wireWelcome(root: HTMLElement, deps: WelcomeDeps): void {
  if (!deps.wide()) return;
  if (!deps.forced && !due(deps.storage, deps.now())) return;
  const hide = () => root.removeAttribute('data-shown');
  root.querySelector('[data-welcome-close]')?.addEventListener('click', hide);
  deps.later(() => {
    root.toggleAttribute('data-shown', true);
    if (!deps.forced) {
      try {
        deps.storage?.setItem(WELCOMED_KEY, new Date(deps.now()).toISOString());
      } catch {
        // Not kept: it may show again next time, which is all that's lost.
      }
    }
    deps.later(hide, WELCOME_STAYS_MS);
  }, WELCOME_AFTER_MS);
}
