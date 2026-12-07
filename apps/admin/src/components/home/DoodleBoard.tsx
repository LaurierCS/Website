/**
 * The LCS Paint board as visitors see it: every stroke in its colour, in the order they were drawn, on the
 * board's dark paper. It is a picture of the board, so screen readers hear how many strokes are on it instead.
 */
import { BOARD_VIEW, strokePath } from '../../lib/doodles/stroke-paths';
import type { Stroke } from '../../types/doodle';
import { strokeColor } from './doodle-styles';

type DoodleBoardProps = {
  strokes: readonly Stroke[];
  /** What the picture shows, read out instead of the strokes, e.g. "The board, with 412 strokes". */
  label: string;
};

export function DoodleBoard({ strokes, label }: DoodleBoardProps) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${BOARD_VIEW.width} ${BOARD_VIEW.height}`}
      className="block aspect-8/3 w-full rounded-field border border-line bg-board"
    >
      {strokes.map((stroke) => (
        <path
          key={stroke.id}
          d={strokePath(stroke)}
          fill="none"
          stroke={strokeColor(stroke.color)}
          strokeWidth={stroke.size}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
