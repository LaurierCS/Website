/**
 * Each palette colour as its token, for drawing strokes on the board. The eraser paints with the board's own
 * colour, so it covers what is under it the way it does on the site.
 */
import type { DoodleColor } from '../../types/doodle';

const STROKE_COLORS: Readonly<Record<DoodleColor, string>> = {
  pink: 'var(--color-pink)',
  orange: 'var(--color-orange)',
  yellow: 'var(--color-yellow)',
  blue: 'var(--color-blue)',
  sky: 'var(--color-sky)',
  white: 'var(--color-white)',
};

/** The colour to draw a stroke with: its palette colour, or the board's for the eraser. */
export function strokeColor(color: DoodleColor | null): string {
  return color ? STROKE_COLORS[color] : 'var(--color-board)';
}
