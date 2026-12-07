/**
 * What the home page may send the `hero` function: a vote, or a stroke drawn on the LCS Paint board. Checked
 * before anything reaches the database. No imports, so the rules run (and are tested) the same anywhere; the
 * database's checks back them up.
 */

/** The Paint window's tools. The shapes are drawn from one corner (or end) to the other. */
export const TOOLS = ['pencil', 'brush', 'eraser', 'rectangle', 'circle', 'line', 'arrow'] as const;
export type Tool = (typeof TOOLS)[number];

const SHAPES: readonly Tool[] = ['rectangle', 'circle', 'line', 'arrow'];

/** The palette, by name; the site draws each with its own colour token. The eraser has no colour. */
export const COLORS = ['pink', 'orange', 'yellow', 'blue', 'sky', 'white'] as const;
export type Color = (typeof COLORS)[number];

/** The board is 1000 by 1000 of its own units, whatever size it's shown at. */
export const BOARD_SIZE = 1000;
/** The most points one hand-drawn stroke may have. */
export const MAX_POINTS = 400;
export const SIZE_RANGE = { min: 1, max: 24 } as const;

/** One stroke as the database saves it: `points` is x, y, x, y… in board units. */
export type Stroke = Readonly<{ tool: Tool; color: Color | null; size: number; points: readonly number[] }>;

export type Read<T> = Readonly<{ ok: true; value: T }> | Readonly<{ ok: false; problems: readonly string[] }>;

// Database ids are UUIDs; anything else can't be an option.
const UUID_RULE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isTool = (value: unknown): value is Tool => TOOLS.some((tool) => tool === value);
const isColor = (value: unknown): value is Color => COLORS.some((color) => color === value);
const isBoardPoint = (value: unknown): value is number =>
  Number.isInteger(value) && typeof value === 'number' && value >= 0 && value <= BOARD_SIZE;

/** Reads a vote's body: `{ optionId }`. */
export function readVote(body: Readonly<Record<string, unknown>>): Read<string> {
  const { optionId } = body;
  return typeof optionId === 'string' && UUID_RULE.test(optionId)
    ? { ok: true, value: optionId.toLowerCase() }
    : { ok: false, problems: ['optionId must be an option id.'] };
}

/** The flat x, y list for `points` (`[[x, y], …]`), or what is wrong with it. */
function readPoints(tool: Tool, points: unknown): Read<readonly number[]> {
  if (!Array.isArray(points)) return { ok: false, problems: ['points must be a list of [x, y] pairs.'] };
  const isShape = SHAPES.includes(tool);
  if (isShape && points.length !== 2) return { ok: false, problems: ['a shape has exactly 2 points.'] };
  if (points.length < 1 || points.length > MAX_POINTS) {
    return { ok: false, problems: [`a stroke has 1 to ${MAX_POINTS} points.`] };
  }
  const flat: number[] = [];
  for (const point of points) {
    if (!Array.isArray(point) || point.length !== 2 || !point.every(isBoardPoint)) {
      return { ok: false, problems: [`each point is [x, y], whole numbers from 0 to ${BOARD_SIZE}.`] };
    }
    flat.push(point[0], point[1]);
  }
  return { ok: true, value: flat };
}

/** Reads a stroke's body: `{ tool, color, size, points }`. */
export function readStroke(body: Readonly<Record<string, unknown>>): Read<Stroke> {
  const { tool, color = null, size, points } = body;
  const problems: string[] = [];

  if (!isTool(tool)) problems.push(`tool must be one of ${TOOLS.join(', ')}.`);
  if (tool === 'eraser' ? color !== null : !isColor(color)) {
    problems.push(tool === 'eraser' ? 'the eraser has no color.' : `color must be one of ${COLORS.join(', ')}.`);
  }
  if (typeof size !== 'number' || !Number.isInteger(size) || size < SIZE_RANGE.min || size > SIZE_RANGE.max) {
    problems.push(`size must be a whole number from ${SIZE_RANGE.min} to ${SIZE_RANGE.max}.`);
  }
  if (!isTool(tool)) return { ok: false, problems };

  const read = readPoints(tool, points);
  if (!read.ok) problems.push(...read.problems);
  if (problems.length > 0 || !read.ok || typeof size !== 'number') return { ok: false, problems };
  return { ok: true, value: { tool, color: isColor(color) ? color : null, size, points: read.value } };
}
