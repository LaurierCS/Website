/**
 * Photos from the camera as the home page shows them. Rows from the photos table are checked here, once.
 */
import { z } from 'zod';

/** A team photo: its address, and what's in it for screen readers (empty when nobody has described it yet). */
export type TeamPhoto = Readonly<{ image: string; alt: string }>;

const PhotoRowSchema = z.object({
  path: z.string().trim().min(1),
  alt: z
    .string()
    .trim()
    .nullable()
    .transform((value) => value ?? ''),
});

/**
 * Team photo rows in the order the credits show them: the ones an exec put in order first, then the ones not put in
 * order yet (0), which keep the order they came in. Read them by `team_sort_order`, then oldest first.
 */
export function inCreditsOrder<T extends { team_sort_order: unknown }>(rows: readonly T[]): readonly T[] {
  return [...rows.filter((row) => row.team_sort_order !== 0), ...rows.filter((row) => row.team_sort_order === 0)];
}

/**
 * A photos table row as a `TeamPhoto`, or null when it has no path. `photoUrl` turns its path in the photos bucket
 * into its address.
 */
export function toTeamPhoto(row: unknown, photoUrl: (path: string) => string): TeamPhoto | null {
  const parsed = PhotoRowSchema.safeParse(row);
  if (!parsed.success) return null;
  return { image: photoUrl(parsed.data.path), alt: parsed.data.alt };
}
