/** Tests the path each tool draws, stretched from board units to the board's 8:3 shape. */
import { strokePath } from '../../../src/lib/doodles/stroke-paths';
import type { Stroke } from '../../../src/types/doodle';

const stroke = (tool: Stroke['tool'], points: number[], size = 4): Stroke => ({
  id: 1,
  tool,
  color: tool === 'eraser' ? null : 'pink',
  size,
  points,
});

describe('strokePath', () => {
  it('joins a hand-drawn stroke point to point, stretched to 800 by 300', () => {
    expect(strokePath(stroke('pencil', [0, 0, 500, 500, 1000, 1000]))).toBe('M0 0L400 150L800 300');
  });

  it('draws a single tap as a dot', () => {
    expect(strokePath(stroke('brush', [500, 500]))).toBe('M400 150h0.1');
  });

  it('draws the eraser the same way as a hand-drawn line', () => {
    expect(strokePath(stroke('eraser', [0, 1000, 1000, 0]))).toBe('M0 300L800 0');
  });

  it('draws a line, a rectangle and a circle between their two corners', () => {
    expect(strokePath(stroke('line', [100, 100, 200, 200]))).toBe('M80 30L160 60');
    expect(strokePath(stroke('rectangle', [100, 100, 200, 200]))).toBe('M80 30H160V60H80Z');
    expect(strokePath(stroke('circle', [100, 100, 200, 200]))).toBe('M80 45A40 15 0 1 0 160 45A40 15 0 1 0 80 45Z');
  });

  it('draws an arrow with its head at the end, sized to the line', () => {
    const path = strokePath(stroke('arrow', [0, 500, 1000, 500], 4));

    // The shaft, then the two sides of the head meeting at the end (800, 150), 16 long at 30 degrees.
    expect(path).toBe('M0 150L800 150M786.1 142L800 150L786.1 158');
  });
});
