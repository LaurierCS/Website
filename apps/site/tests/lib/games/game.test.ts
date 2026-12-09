import { describe, expect, it } from 'vitest';
import { between, inset, overlaps, roll } from '../../../src/lib/games/game';
import { keepBest, readBest, scoreText } from '../../../src/lib/games/scores';

/** A stand-in for the browser's storage. */
function memoryStorage(start: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(start));
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

describe('the games’ shared rules', () => {
  it('tells boxes that overlap from ones that only touch', () => {
    const a = { x: 0, y: 0, width: 10, height: 10 };
    expect(overlaps(a, { x: 9, y: 9, width: 10, height: 10 })).toBe(true);
    expect(overlaps(a, { x: 10, y: 0, width: 10, height: 10 })).toBe(false);
    expect(inset(a, 2)).toEqual({ x: 2, y: 2, width: 6, height: 6 });
  });

  it('rolls the same numbers from the same seed, each from 0 up to 1', () => {
    const first = roll(42);
    expect(roll(42)).toEqual(first);
    expect(roll(first.seed).value).not.toBe(first.value);
    expect(first.value).toBeGreaterThanOrEqual(0);
    expect(first.value).toBeLessThan(1);
    expect(between(0.5, 10, 20)).toBe(15);
  });
});

describe('best scores', () => {
  it('keeps a score only when it beats the best on this device', () => {
    const storage = memoryStorage();
    expect(keepBest(storage, 'coco-hop', 120.7)).toBe(true);
    expect(keepBest(storage, 'coco-hop', 90)).toBe(false);
    expect(keepBest(storage, 'coco-flap', 3)).toBe(true);
    expect(readBest(storage)).toEqual({ 'coco-hop': 120, 'coco-flap': 3 });
  });

  it('reads anything else under its key as no scores, and works without storage', () => {
    expect(readBest(memoryStorage({ 'lcs-arcade-best': 'not json' }))).toEqual({});
    expect(readBest(memoryStorage({ 'lcs-arcade-best': '{"coco-hop":-4}' }))).toEqual({});
    expect(readBest(null)).toEqual({});
    expect(keepBest(null, 'coco-hop', 5)).toBe(true);
  });

  it('shows a score as five digits', () => {
    expect(scoreText(128.9)).toBe('00128');
  });
});
