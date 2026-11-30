/**
 * An LCS event as the admin works with it, matching the v2 `events` table and its cover photo.
 */
import { z } from 'zod';

export const EVENT_CATEGORIES = ['review', 'social', 'career', 'workshop', 'hackathon', 'meet_the_pros'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

/** In person (in a building and room) or online (a meeting link, no place). */
export const EVENT_FORMATS = ['in_person', 'online'] as const;
export type EventFormat = (typeof EVENT_FORMATS)[number];

/** What to expect, shown as pills on the event's page. The database only accepts these. */
export const EVENT_HIGHLIGHTS = ['food', 'snacks', 'drinks', 'speaker_series'] as const;
export type EventHighlight = (typeof EVENT_HIGHLIGHTS)[number];

/** The event's link name, as in lauriercs.org/events/<slug>: lowercase letters and numbers joined by single dashes. */
export const EventSlugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes, like spooktacular-2026.')
  .max(80, 'Keep the link name under 80 characters.');

/** A colour as `#rrggbb` in lowercase, the only form the database accepts. */
export const HexColourSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/, 'Pick a colour like #ff9770.');

export const EventSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1, 'Give the event a title.'),
  /** Limited Markdown (bold, italic, links, paragraphs, bullet lists). */
  description: z.string().nullable(),
  /** The day, as `YYYY-MM-DD` in the club's time zone. */
  date: z.iso.date('Pick the day of the event.'),
  category: z.enum(EVENT_CATEGORIES),
  slug: EventSlugSchema,
  /** PostgreSQL `time`, e.g. `17:30:00`. */
  startTime: z.string().nullable(),
  endTime: z.string().nullable(),
  format: z.enum(EVENT_FORMATS),
  /** A code from `buildings`, for an in-person event. */
  buildingCode: z.string().nullable(),
  room: z.string().nullable(),
  /** The old free-text place, kept until every event has a building and room. */
  location: z.string().nullable(),
  /** The Zoom, Google Meet or Discord link of an online event. */
  meetingUrl: z.url().nullable(),
  /** The live stream or recording. An event is streamed when it has one. */
  streamUrl: z.url().nullable(),
  highlights: z.array(z.enum(EVENT_HIGHLIGHTS)).readonly(),
  dressCode: z.string().nullable(),
  /** The event's own colours; null uses the LCS default (yellow and pink). */
  primaryColour: HexColourSchema.nullable(),
  secondaryColour: HexColourSchema.nullable(),
  /** Path in the `event-media` bucket for the cover photo, when there is one. */
  coverPath: z.string().nullable(),
  coverPhotoId: z.uuid().nullable(),
  pictureUrl: z.url().nullable(),
});
export type Event = Readonly<z.infer<typeof EventSchema>>;

/**
 * The parts of an event an exec fills in. Their names mirror the app's fields, then map to v2 columns in
 * `events.ts`. Leaving the slug out lets the database pick one from the title and year.
 */
export type EventFields = Readonly<
  Pick<
    Event,
    | 'title'
    | 'date'
    | 'category'
    | 'startTime'
    | 'endTime'
    | 'format'
    | 'buildingCode'
    | 'room'
    | 'location'
    | 'meetingUrl'
    | 'description'
    | 'streamUrl'
    | 'highlights'
    | 'dressCode'
    | 'primaryColour'
    | 'secondaryColour'
  > & { slug?: Event['slug'] }
>;

/** Whether the event is streamed: it has a stream link. */
export function isStreamed(event: Pick<Event, 'streamUrl'>): boolean {
  return event.streamUrl !== null;
}

/**
 * Where an event is, in a few characters for a ticket: "N2085", "LH · 3rd floor staircase", "AC" or "Online".
 * Before a building is picked it is the old free-text location; null when nothing is known yet.
 */
export function placeLabel(event: Pick<Event, 'format' | 'buildingCode' | 'room' | 'location'>): string | null {
  if (event.format === 'online') return 'Online';
  if (event.buildingCode === null) return event.location;
  if (event.room === null) return event.buildingCode;
  // A room number joins its building the way students write it ("BA201", "P110A/B"); words get a dot.
  return /^\d\S*$/.test(event.room) ? `${event.buildingCode}${event.room}` : `${event.buildingCode} · ${event.room}`;
}

/** What an event's ticket shows. A ticket for an event still being filled in may not have a day yet. */
export type TicketFace = Readonly<Pick<Event, 'title' | 'location' | 'pictureUrl'> & { date: string | null; time: string | null }>;

/**
 * Whether an event, saved or about to be, is today or later. `today` is `YYYY-MM-DD` in the club's zone
 * (`clubToday()`).
 */
export function isUpcoming(event: Pick<Event, 'date'>, today: string): boolean {
  // Both are YYYY-MM-DD, so comparing the text compares the days.
  return event.date >= today;
}

/** Where an event sits in time: the very next one, any other one still to come, or one that has happened. */
export const EVENT_STATUSES = ['next-up', 'upcoming', 'past'] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export type EventWithStatus = Readonly<{ event: Event; status: EventStatus }>;

/**
 * Each event with its status, in the order given. "Next up" is the soonest event dated today or later; when two
 * share that day, the first one given wins. `today` is `YYYY-MM-DD` in the club's zone (`clubToday()`).
 */
export function withStatuses(events: readonly Event[], today: string): readonly EventWithStatus[] {
  const nextUp = events
    .filter((event) => isUpcoming(event, today))
    // Dates are YYYY-MM-DD, so comparing the text compares the days.
    .reduce<Event | undefined>((soonest, event) => (soonest === undefined || event.date < soonest.date ? event : soonest), undefined);
  return events.map((event) => ({
    event,
    status: event === nextUp ? 'next-up' : isUpcoming(event, today) ? 'upcoming' : 'past',
  }));
}