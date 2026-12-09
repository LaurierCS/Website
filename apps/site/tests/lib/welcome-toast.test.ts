// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  WELCOME_AFTER_MS,
  WELCOME_AGAIN_MS,
  WELCOME_STAYS_MS,
  WELCOMED_KEY,
  wireWelcome,
} from '../../src/lib/welcome-toast';

/** Storage kept in memory, which can be told to refuse every write. */
function memoryStorage(refuse = false): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => {
      if (refuse) throw new Error('Storage is full.');
      items.set(key, value);
    },
  };
}

let root: HTMLElement;
// What's waiting to run, in order, with how long it waits.
let waiting: { run: () => void; ms: number }[];
const later = (run: () => void, ms: number) => void waiting.push({ run, ms });
const runNext = () => waiting.shift()?.run();
// 9 December 2026, noon UTC.
const NOW = Date.UTC(2026, 11, 9, 12);
const at = (ms: number) => new Date(ms).toISOString();
/** What the page passes, wide and not asked for by the address unless `changes` says otherwise. */
const deps = (storage: Storage | null, changes: Partial<Parameters<typeof wireWelcome>[1]> = {}) => ({
  storage,
  wide: () => true,
  later,
  now: () => NOW,
  forced: false,
  ...changes,
});

beforeEach(() => {
  document.body.innerHTML = '<div id="toast"><button type="button" data-welcome-close>Dismiss</button></div>';
  root = document.querySelector<HTMLElement>('#toast') ?? document.body;
  waiting = [];
});

describe('the welcome notification', () => {
  it('slides in a moment after a first visit, is remembered, and goes by itself after a while', () => {
    const storage = memoryStorage();
    wireWelcome(root, deps(storage));
    expect(root.hasAttribute('data-shown')).toBe(false);
    expect(waiting[0]?.ms).toBe(WELCOME_AFTER_MS);
    runNext();
    expect(root.hasAttribute('data-shown')).toBe(true);
    expect(storage.getItem(WELCOMED_KEY)).toBe(at(NOW));
    expect(waiting[0]?.ms).toBe(WELCOME_STAYS_MS);
    runNext();
    expect(root.hasAttribute('data-shown')).toBe(false);
  });

  it('goes when it is dismissed', () => {
    wireWelcome(root, deps(memoryStorage()));
    runNext();
    root.querySelector<HTMLButtonElement>('[data-welcome-close]')?.click();
    expect(root.hasAttribute('data-shown')).toBe(false);
  });

  it('comes once a month at most: not again soon after, nor on a phone', () => {
    const storage = memoryStorage();
    storage.setItem(WELCOMED_KEY, at(NOW - WELCOME_AGAIN_MS + 60_000));
    wireWelcome(root, deps(storage));
    wireWelcome(root, deps(memoryStorage(), { wide: () => false }));
    expect(waiting).toEqual([]);
  });

  it('welcomes someone back after a long while away, and remembers the new time', () => {
    const storage = memoryStorage();
    storage.setItem(WELCOMED_KEY, at(NOW - WELCOME_AGAIN_MS));
    wireWelcome(root, deps(storage));
    runNext();
    expect(root.hasAttribute('data-shown')).toBe(true);
    expect(storage.getItem(WELCOMED_KEY)).toBe(at(NOW));
  });

  it('counts a device kept from before the time was remembered as welcomed just now', () => {
    const storage = memoryStorage();
    storage.setItem(WELCOMED_KEY, '1');
    wireWelcome(root, deps(storage));
    expect(waiting).toEqual([]);
    expect(storage.getItem(WELCOMED_KEY)).toBe(at(NOW));
  });

  it('shows when the address asks for it, whatever the device remembers, and remembers nothing', () => {
    const storage = memoryStorage();
    storage.setItem(WELCOMED_KEY, at(NOW));
    wireWelcome(root, deps(storage, { forced: true, now: () => NOW + 1000 }));
    runNext();
    expect(root.hasAttribute('data-shown')).toBe(true);
    expect(storage.getItem(WELCOMED_KEY)).toBe(at(NOW));
    wireWelcome(root, deps(null, { forced: true, wide: () => false }));
    expect(waiting.map((wait) => wait.ms)).toEqual([WELCOME_STAYS_MS]);
  });

  it('never nags where storage is off, and still shows where it only refuses to keep it', () => {
    wireWelcome(root, deps(null));
    expect(waiting).toEqual([]);
    wireWelcome(root, deps(memoryStorage(true)));
    runNext();
    expect(root.hasAttribute('data-shown')).toBe(true);
  });
});
