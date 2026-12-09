/**
 * The welcome notification a first visit gets on the desktop side by side: it slides in a moment after the page
 * opens, says what the desktop does, and goes by itself after a while or when closed. The device remembers it has
 * been shown, so it comes once; a phone, with no windows to drag, never gets it.
 */

/** The key the device keeps, once the welcome has been shown. */
export const WELCOMED_KEY = 'lcs-welcomed';
/** How long after the page opens it slides in, and how long it stays. */
export const WELCOME_AFTER_MS = 1500;
export const WELCOME_STAYS_MS = 10000;

export type WelcomeDeps = Readonly<{
  storage: Storage | null;
  /** Whether the desktop is side by side, where windows open and move. */
  wide: () => boolean;
  /** Runs `run` after `ms` milliseconds. */
  later: (run: () => void, ms: number) => void;
}>;

/** Whether this device has had the welcome. Storage that refuses to answer counts as yes, so it never nags. */
function welcomed(storage: Storage | null): boolean {
  try {
    return storage === null || storage.getItem(WELCOMED_KEY) !== null;
  } catch {
    return true;
  }
}

/** Wires up the notification `root`: its `data-shown` slides it in, and `[data-welcome-close]` dismisses it. */
export function wireWelcome(root: HTMLElement, deps: WelcomeDeps): void {
  if (!deps.wide() || welcomed(deps.storage)) return;
  const hide = () => root.removeAttribute('data-shown');
  root.querySelector('[data-welcome-close]')?.addEventListener('click', hide);
  deps.later(() => {
    root.toggleAttribute('data-shown', true);
    try {
      deps.storage?.setItem(WELCOMED_KEY, '1');
    } catch {
      // Not kept: it may show again next time, which is all that's lost.
    }
    deps.later(hide, WELCOME_STAYS_MS);
  }, WELCOME_AFTER_MS);
}
