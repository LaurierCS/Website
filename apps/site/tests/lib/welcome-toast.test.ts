// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { WELCOME_AFTER_MS, WELCOME_STAYS_MS, WELCOMED_KEY, wireWelcome } from '../../src/lib/welcome-toast';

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

beforeEach(() => {
  document.body.innerHTML = '<div id="toast"><button type="button" data-welcome-close>Dismiss</button></div>';
  root = document.querySelector<HTMLElement>('#toast') ?? document.body;
  waiting = [];
});

describe('the welcome notification', () => {
  it('slides in a moment after a first visit, is remembered, and goes by itself after a while', () => {
    const storage = memoryStorage();
    wireWelcome(root, { storage, wide: () => true, later });
    expect(root.hasAttribute('data-shown')).toBe(false);
    expect(waiting[0]?.ms).toBe(WELCOME_AFTER_MS);
    runNext();
    expect(root.hasAttribute('data-shown')).toBe(true);
    expect(storage.getItem(WELCOMED_KEY)).not.toBeNull();
    expect(waiting[0]?.ms).toBe(WELCOME_STAYS_MS);
    runNext();
    expect(root.hasAttribute('data-shown')).toBe(false);
  });

  it('goes when it is dismissed', () => {
    wireWelcome(root, { storage: memoryStorage(), wide: () => true, later });
    runNext();
    root.querySelector<HTMLButtonElement>('[data-welcome-close]')?.click();
    expect(root.hasAttribute('data-shown')).toBe(false);
  });

  it('comes once: a device that has had it, or a phone, never gets it again', () => {
    const storage = memoryStorage();
    storage.setItem(WELCOMED_KEY, '1');
    wireWelcome(root, { storage, wide: () => true, later });
    wireWelcome(root, { storage: memoryStorage(), wide: () => false, later });
    expect(waiting).toEqual([]);
  });

  it('never nags where storage is off, and still shows where it only refuses to keep it', () => {
    wireWelcome(root, { storage: null, wide: () => true, later });
    expect(waiting).toEqual([]);
    wireWelcome(root, { storage: memoryStorage(true), wide: () => true, later });
    runNext();
    expect(root.hasAttribute('data-shown')).toBe(true);
  });
});
