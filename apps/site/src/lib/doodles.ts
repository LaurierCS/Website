/**
 * The LCS Paint board on the home page's desktop: the strokes people drew, checked here once as they come from the
 * `doodle_strokes` table. Points are in the board's own units, 0 to 1000 across and 0 to 1000 down, so a drawing
 * lands in the same place at every size.
 */
import { z } from 'zod';

export const DOODLE_TOOLS = ['pencil', 'brush', 'eraser', 'rectangle', 'circle', 'line', 'arrow'] as const;
export type DoodleTool = (typeof DOODLE_TOOLS)[number];

/** The palette, by name; each is drawn with its own colour token. The eraser has none. */
export const DOODLE_COLORS = ['pink', 'orange', 'yellow', 'blue', 'sky', 'white'] as const;
export type DoodleColor = (typeof DOODLE_COLORS)[number];

/** The largest board unit; points run from 0 to this, both ways. */
export const BOARD_UNITS = 1000;

/** How many of the newest strokes the board draws; the admin shows the same number. */
export const STROKES_SHOWN = 2000;

const StrokeSchema = z
  .object({
    id: z.number().int(),
    tool: z.enum(DOODLE_TOOLS),
    color: z.enum(DOODLE_COLORS).nullable(),
    size: z.number().int().min(1).max(24),
    /** x, y, x, y… */
    points: z.array(z.number().int().min(0).max(BOARD_UNITS)).min(2),
  })
  .refine((stroke) => stroke.points.length % 2 === 0, 'points come in x, y pairs')
  .refine((stroke) => (stroke.tool === 'eraser') === (stroke.color === null), 'only the eraser has no colour');
export type Stroke = Readonly<z.infer<typeof StrokeSchema>>;

/** A `doodle_strokes` row as a `Stroke`, or null when it can't be drawn (a bad tool, colour, size or points). */
export function toStroke(row: unknown): Stroke | null {
  const parsed = StrokeSchema.safeParse(row);
  return parsed.success ? parsed.data : null;
}
