/**
 * Drawing on the LCS Paint board: the tools the window offers and how wide each draws, turning where the pointer is
 * into board units, collecting a stroke's points as the pen moves, and the lines people are drawing right now, sent
 * live before they are saved. No page code here, so all of it is tested on its own.
 */
import { z } from 'zod';
import { BOARD_UNITS, DOODLE_COLORS, DOODLE_TOOLS, type DoodleColor, type DoodleTool, type Stroke } from './doodles';

/** A stroke before it is saved, so before it has an id. */
export type NewStroke = Readonly<Omit<Stroke, 'id' | 'points'> & { points: readonly number[] }>;

/** The shapes, drawn from one corner (or end) to the other; the window keeps them behind one button. */
export const SHAPES = ['rectangle', 'circle', 'line', 'arrow'] as const satisfies readonly DoodleTool[];
export type Shape = (typeof SHAPES)[number];

export const isShape = (tool: DoodleTool): tool is Shape => SHAPES.some((shape) => shape === tool);

/** How wide each tool starts out drawing, on the board's 800-wide view; the window says it as "brush · 6px". */
export const TOOL_SIZES: Readonly<Record<DoodleTool, number>> = {
  pencil: 3,
  brush: 6,
  eraser: 16,
  rectangle: 4,
  circle: 4,
  line: 4,
  arrow: 4,
};

/** The widths a tool steps through when its size is clicked, thinnest first; the database allows 1 to 24. */
export const WIDTHS = [2, 3, 4, 6, 10, 16, 24] as const;

/** The next width up from `width`, back to the thinnest after the widest. */
export function nextWidth(width: number): number {
  return WIDTHS.find((step) => step > width) ?? WIDTHS[0];
}

/** "brush · 6px": the tool in hand and how wide it draws. */
export function toolLabel(tool: DoodleTool, width: number): string {
  return `${tool} · ${width}px`;
}

/** What screen readers hear for the board: "The LCS Paint board, with 12 strokes on it". */
export function boardDescription(strokes: number): string {
  return `The LCS Paint board, with ${strokes === 1 ? 'one stroke' : `${strokes} strokes`} on it`;
}

/** The most points a stroke drawn by hand keeps; the `hero` function refuses more. */
export const MAX_POINTS = 400;

// A hand-drawn stroke takes a new point only once the pen has moved this far (in board units), so a slow line
// doesn't use up its points standing still.
const MIN_STEP = 4;

type Box = Readonly<{ left: number; top: number; width: number; height: number }>;

/** Where the pointer at (`clientX`, `clientY`) is on a board drawn in `box`, in whole board units. */
export function toBoardPoint(clientX: number, clientY: number, box: Box): readonly [number, number] {
  const unit = (offset: number, length: number) =>
    Math.min(BOARD_UNITS, Math.max(0, Math.round((offset / Math.max(length, 1)) * BOARD_UNITS)));
  return [unit(clientX - box.left, box.width), unit(clientY - box.top, box.height)];
}

/** The first points of a stroke started at `point`: a shape starts as a dot, both its corners in one place. */
export function startPoints(tool: DoodleTool, point: readonly [number, number]): readonly number[] {
  return isShape(tool) ? [...point, ...point] : [...point];
}

/**
 * The stroke's points once the pen has moved to `point`. A shape keeps its start and moves its end; a stroke drawn
 * by hand gains the point when it is far enough from the last one and the stroke isn't full.
 */
export function movePoints(
  tool: DoodleTool,
  points: readonly number[],
  point: readonly [number, number],
): readonly number[] {
  if (isShape(tool)) return [points[0] ?? point[0], points[1] ?? point[1], ...point];
  if (isFull(tool, points)) return points;
  const [lastX = point[0], lastY = point[1]] = points.slice(-2);
  return Math.hypot(point[0] - lastX, point[1] - lastY) < MIN_STEP ? points : [...points, ...point];
}

/**
 * Whether a stroke drawn by hand has all the points it may have. The window then saves it and carries on with a new
 * stroke from the same place, so a long line never stops.
 */
export function isFull(tool: DoodleTool, points: readonly number[]): boolean {
  return !isShape(tool) && points.length / 2 >= MAX_POINTS;
}

/**
 * The same text for the same stroke, wherever it comes from: a stroke this page drew and the saved one that comes
 * back live have the same key, so the board draws it once.
 */
export function strokeKey(stroke: Pick<NewStroke, 'tool' | 'color' | 'size' | 'points'>): string {
  return `${stroke.tool}|${stroke.color ?? ''}|${stroke.size}|${stroke.points.join(',')}`;
}

/** Each colour as the board draws it, from the colour tokens; the eraser paints in the board's own colour. */
const STROKE_COLORS: Readonly<Record<DoodleColor, string>> = {
  pink: 'var(--color-pink)',
  orange: 'var(--color-orange)',
  yellow: 'var(--color-yellow)',
  blue: 'var(--color-blue)',
  sky: 'var(--color-sky)',
  white: 'var(--color-white)',
};

export function strokeColor(color: DoodleColor | null): string {
  return color ? STROKE_COLORS[color] : 'var(--color-board)';
}

/**
 * A line someone is drawing right now, sent to everyone with the board open before it is saved. `by` tells one
 * person's line from another's; `done` means the pen lifted, and the saved stroke is on its way.
 */
const LiveLineSchema = z
  .object({
    by: z.string().min(1).max(40),
    tool: z.enum(DOODLE_TOOLS),
    color: z.enum(DOODLE_COLORS).nullable(),
    size: z.number().int().min(1).max(24),
    points: z
      .array(z.number().int().min(0).max(BOARD_UNITS))
      .min(2)
      .max(MAX_POINTS * 2),
    done: z.boolean(),
  })
  .refine((line) => line.points.length % 2 === 0, 'points come in x, y pairs')
  .refine((line) => (line.tool === 'eraser') === (line.color === null), 'only the eraser has no colour');
export type LiveLine = Readonly<z.infer<typeof LiveLineSchema>>;

/** What another page sent as a `LiveLine`, or null. Anyone can send to the board's channel, so it is checked. */
export function toLiveLine(payload: unknown): LiveLine | null {
  const parsed = LiveLineSchema.safeParse(payload);
  return parsed.success ? parsed.data : null;
}
