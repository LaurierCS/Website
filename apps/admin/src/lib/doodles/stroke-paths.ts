/**
 * How a stroke is drawn: one SVG path per stroke, on a board 800 by 300 wide, the 8:3 shape the site's Paint
 * window has. Points are stored in board units (0 to 1000 both ways), so they are stretched to that shape here.
 * Kept apart from the board that shows them, so every tool's shape is tested once.
 */
import { BOARD_UNITS, type Stroke } from '../../types/doodle';

export const BOARD_VIEW = { width: 800, height: 300 } as const;

type Point = Readonly<{ x: number; y: number }>;

/** Rounded to a tenth, so paths stay short. */
const short = (value: number) => Math.round(value * 10) / 10;

function pointsOf(stroke: Stroke): readonly Point[] {
  const points: Point[] = [];
  for (let index = 0; index + 1 < stroke.points.length; index += 2) {
    points.push({
      x: short(((stroke.points[index] ?? 0) * BOARD_VIEW.width) / BOARD_UNITS),
      y: short(((stroke.points[index + 1] ?? 0) * BOARD_VIEW.height) / BOARD_UNITS),
    });
  }
  return points;
}

const at = ({ x, y }: Point) => `${x} ${y}`;

/** The path for one stroke: the line drawn by hand, or the shape between its two corners or ends. */
export function strokePath(stroke: Stroke): string {
  const points = pointsOf(stroke);
  const [start, end] = [points[0] ?? { x: 0, y: 0 }, points[1] ?? points[0] ?? { x: 0, y: 0 }];

  switch (stroke.tool) {
    case 'pencil':
    case 'brush':
    case 'eraser':
      // A single tap is a dot: a line too short to see, which the round end draws as a circle.
      return points.length === 1 ? `M${at(start)}h0.1` : `M${points.map(at).join('L')}`;
    case 'line':
      return `M${at(start)}L${at(end)}`;
    case 'rectangle':
      return `M${at(start)}H${end.x}V${end.y}H${start.x}Z`;
    case 'circle': {
      const rx = short(Math.abs(end.x - start.x) / 2);
      const ry = short(Math.abs(end.y - start.y) / 2);
      const cx = short((start.x + end.x) / 2);
      const cy = short((start.y + end.y) / 2);
      return `M${short(cx - rx)} ${cy}A${rx} ${ry} 0 1 0 ${short(cx + rx)} ${cy}A${rx} ${ry} 0 1 0 ${short(cx - rx)} ${cy}Z`;
    }
    case 'arrow':
      return `M${at(start)}L${at(end)}${arrowHead(start, end, stroke.size)}`;
  }
}

/** Two short lines back from the arrow's end, either side of it, sized to the line's width. */
function arrowHead(start: Point, end: Point, size: number): string {
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const length = 8 + size * 2;
  const side = (turn: number) => ({
    x: short(end.x - length * Math.cos(angle + turn)),
    y: short(end.y - length * Math.sin(angle + turn)),
  });
  return `M${at(side(Math.PI / 6))}L${at(end)}L${at(side(-Math.PI / 6))}`;
}
