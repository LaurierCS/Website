/**
 * The club's events as the home page shows them (the "Next up" card, the calendar and the tickets), read from the
 * events table. Rows are checked here, once, so components get typed events.
 */
import { z } from 'zod';
import type { ClockTime, IsoDate } from './dates';
import { PLACE_COLUMNS, PlaceRowSchema, placeLabel } from './places';

/** One event, as the home page shows it. `time` and `location` can be unknown yet ("TBA"). */
export type ClubEvent = Readonly<{
  id: string;
  /** Its link name: the event's page is `/events/<slug>`. */
  slug: string;
  title: string;
  date: IsoDate;
  time: ClockTime | null;
  location: string | null;
  photoUrl: string | null;
}>;

/** The columns `toClubEvent` reads. */
export const CLUB_EVENT_COLUMNS = `id, slug, title, date, start_time, poster_path, ${PLACE_COLUMNS}`;

const ClubEventRowSchema = PlaceRowSchema.extend({
  id: z.uuid(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  title: z.string().trim().min(1),
  date: z.iso.date(),
  // PostgreSQL's time, "19:30:00"; the site shows hours and minutes.
  start_time: z
    .string()
    .regex(/^\d{2}:\d{2}/)
    .nullable(),
  poster_path: z.string().trim().min(1).nullable(),
});

/**
 * An events table row as a `ClubEvent`, or null when it can't be one (no link name, title or date). `pictureUrl`
 * turns the poster's path in the events bucket into its address.
 */
export function toClubEvent(row: unknown, pictureUrl: (path: string) => string): ClubEvent | null {
  const parsed = ClubEventRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { id, slug, title, date, start_time, poster_path } = parsed.data;
  return {
    id,
    slug,
    title,
    date,
    time: start_time === null ? null : start_time.slice(0, 5),
    location: placeLabel(parsed.data),
    photoUrl: poster_path === null ? null : pictureUrl(poster_path),
  };
}
