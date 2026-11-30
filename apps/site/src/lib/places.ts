/**
 * Where an event is, read from the events table: online, or a building and room. Events saved before buildings
 * existed only have the old free-text `location`, which is used until an exec picks a building.
 */
import { z } from 'zod';

/** The columns that say where an event is. Select these with every event the site shows a place for. */
export const PLACE_COLUMNS = 'format, building_code, room, location';

const optionalText = z
  .string()
  .trim()
  .nullable()
  .transform((value) => value || null);

/** Those columns, checked. */
export const PlaceRowSchema = z.object({
  format: z.enum(['in_person', 'online']),
  building_code: optionalText,
  room: optionalText,
  location: optionalText,
});
export type PlaceRow = z.infer<typeof PlaceRowSchema>;

/**
 * Where an event is, short, the way a ticket says it: "N2085", "LH · 3rd floor staircase", "AC" or "Online".
 * Null when nothing is known yet (the site says "Location TBA").
 */
export function placeLabel(place: PlaceRow): string | null {
  if (place.format === 'online') return 'Online';
  if (place.building_code === null) return place.location;
  if (place.room === null) return place.building_code;
  // A room number joins its building the way students write it ("BA201", "P110A/B"); words get a dot.
  return /^\d\S*$/.test(place.room) ? `${place.building_code}${place.room}` : `${place.building_code} · ${place.room}`;
}
