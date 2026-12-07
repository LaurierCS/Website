/**
 * What the home page shows that isn't the poll or the board, matching the one row of v2 `home_settings` (step
 * 25): whether visitors can draw, the sticky note's lines, and the poster on the clubhouse wall. The sticky note's
 * limits live here, so the editor and the checks on what Supabase sends back can't disagree.
 */
import { z } from 'zod';

export const STICKY_LINES_MAX = 3;
export const STICKY_LINE_MAX = 28;

export const StickyLineSchema = z
  .string()
  .trim()
  .min(1)
  .max(STICKY_LINE_MAX, `Keep each line to ${STICKY_LINE_MAX} characters so it fits on the note.`);

export const HomeSettingsSchema = z.object({
  drawingOn: z.boolean(),
  stickyLines: z.array(StickyLineSchema).max(STICKY_LINES_MAX),
  /** Where the poster is in the `site-media` bucket; null means the site's own default poster. */
  roomPosterPath: z.string().nullable(),
  roomPosterUrl: z.url().nullable(),
});
export type HomeSettings = Readonly<z.infer<typeof HomeSettingsSchema>>;
