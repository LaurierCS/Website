/**
 * What execs set for the home page's desktop in the admin, from the one row of `home_settings`: whether visitors
 * can draw on the Paint window, the sticky note's lines, and the poster on the crew-cam's wall. Checked here once.
 */
import { z } from 'zod';

export type HomeSettings = Readonly<{
  drawingOn: boolean;
  stickyLines: readonly string[];
  /** The exec's poster, or null for the site's own. */
  roomPosterUrl: string | null;
}>;

const SettingsRowSchema = z.object({
  drawing_on: z.boolean(),
  // The database keeps these to 3 trimmed lines of up to 28 characters; a bad line is dropped, not the note.
  sticky_lines: z.array(z.string().trim().min(1).max(28).nullable().catch(null)).max(3),
  // Where the poster is in the site bucket, not its address.
  room_poster_path: z.string().trim().min(1).nullable().catch(null),
});

/**
 * The settings row as `HomeSettings`, or null when it can't be read. `posterUrl` turns the poster's path in the
 * site bucket into its address.
 */
export function toHomeSettings(row: unknown, posterUrl: (path: string) => string): HomeSettings | null {
  const parsed = SettingsRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { drawing_on, sticky_lines, room_poster_path } = parsed.data;
  return {
    drawingOn: drawing_on,
    stickyLines: sticky_lines.flatMap((line) => line ?? []),
    roomPosterUrl: room_poster_path ? posterUrl(room_poster_path) : null,
  };
}
