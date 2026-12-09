import { describe, expect, it } from 'vitest';
import {
  boardDescription,
  isFull,
  MAX_POINTS,
  movePoints,
  nextWidth,
  startPoints,
  strokeColor,
  strokeKey,
  toBoardPoint,
  toLiveLine,
  toolLabel,
} from '../../src/lib/paint';

const BOX = { left: 100, top: 50, width: 400, height: 150 };

describe('toBoardPoint', () => {
  it('turns where the pointer is into whole board units', () => {
    expect(toBoardPoint(300, 125, BOX)).toEqual([500, 500]);
    expect(toBoardPoint(101, 51, BOX)).toEqual([3, 7]);
  });

  it('keeps a pointer dragged off the board on its edge', () => {
    expect(toBoardPoint(0, 0, BOX)).toEqual([0, 0]);
    expect(toBoardPoint(900, 900, BOX)).toEqual([1000, 1000]);
  });
});

describe('a stroke as the pen moves', () => {
  it('starts a shape as both corners in one place, and a hand-drawn stroke as one point', () => {
    expect(startPoints('rectangle', [10, 20])).toEqual([10, 20, 10, 20]);
    expect(startPoints('brush', [10, 20])).toEqual([10, 20]);
  });

  it('moves the end of a shape and keeps its start', () => {
    expect(movePoints('line', [10, 20, 10, 20], [300, 400])).toEqual([10, 20, 300, 400]);
    expect(movePoints('line', [10, 20, 300, 400], [500, 600])).toEqual([10, 20, 500, 600]);
  });

  it('adds a point to a hand-drawn stroke once the pen has moved far enough', () => {
    expect(movePoints('pencil', [10, 10], [11, 12])).toEqual([10, 10]);
    expect(movePoints('pencil', [10, 10], [20, 10])).toEqual([10, 10, 20, 10]);
  });

  it('stops a hand-drawn stroke at the most points it may have', () => {
    const full = Array.from({ length: MAX_POINTS * 2 }, (_, index) => index);
    expect(isFull('brush', full)).toBe(true);
    expect(movePoints('brush', full, [999, 999])).toBe(full);
    expect(isFull('brush', full.slice(2))).toBe(false);
    expect(isFull('circle', [1, 2, 3, 4])).toBe(false);
  });
});

describe('what the window says', () => {
  it('names the tool in hand and how wide it draws', () => {
    expect(toolLabel('brush', 6)).toBe('brush · 6px');
    expect(toolLabel('eraser', 16)).toBe('eraser · 16px');
  });

  it('steps a width up, and back to the thinnest after the widest', () => {
    expect(nextWidth(3)).toBe(4);
    expect(nextWidth(5)).toBe(6);
    expect(nextWidth(24)).toBe(2);
  });

  it('describes the board by how many strokes are on it', () => {
    expect(boardDescription(1)).toBe('The LCS Paint board, with one stroke on it');
    expect(boardDescription(12)).toBe('The LCS Paint board, with 12 strokes on it');
  });

  it("draws a colour with its token, and the eraser in the board's colour", () => {
    expect(strokeColor('sky')).toBe('var(--color-sky)');
    expect(strokeColor(null)).toBe('var(--color-board)');
  });
});

describe('strokeKey', () => {
  it('is the same for the same stroke, saved or not, and differs when anything differs', () => {
    const drawn = { tool: 'brush', color: 'pink', size: 6, points: [1, 2, 3, 4] } as const;
    const saved = { ...drawn, id: 9 };
    expect(strokeKey(saved)).toBe(strokeKey(drawn));
    expect(strokeKey({ ...drawn, points: [1, 2, 3, 5] })).not.toBe(strokeKey(drawn));
    expect(strokeKey({ ...drawn, color: 'blue' })).not.toBe(strokeKey(drawn));
  });
});

describe('toLiveLine', () => {
  const line = { by: 'page-1', tool: 'brush', color: 'pink', size: 6, points: [1, 2, 3, 4], done: false };

  it('reads a line someone is drawing', () => {
    expect(toLiveLine(line)).toEqual(line);
  });

  it('refuses what another page could send that the board cannot draw', () => {
    expect(toLiveLine({ ...line, points: [1, 2, 3] })).toBeNull();
    expect(toLiveLine({ ...line, points: [1, 2000] })).toBeNull();
    expect(toLiveLine({ ...line, tool: 'eraser' })).toBeNull();
    expect(toLiveLine({ ...line, size: 99 })).toBeNull();
    expect(toLiveLine({ ...line, by: '' })).toBeNull();
    expect(toLiveLine('scribble')).toBeNull();
  });
});
