/**
 * The Meet the Professionals speakers as the home page shows them: one edition (the term and the room) and its
 * speakers, each with their company. Rows from the events table, with its hosts, their companies and the photos
 * they're tagged in, are checked here, once.
 */
import { z } from 'zod';
import { termOf } from './dates';
import { PlaceRowSchema, placeLabel } from './places';

/** One speaker, as the spotlight shows them. Their links can be missing; then the button is left out. */
export type Speaker = Readonly<{
  name: string;
  role: string;
  company: string;
  linkedin: string | null;
  website: string | null;
  /** Their headshot's address. */
  photo: string;
  /** Their first photo from the event, or the event's poster until they're tagged in one. */
  eventPhoto: string;
  /** Their company's logo framed for their spot in the speaker row while they're shown. */
  logo: string;
  /** Their company's logo framed for the back of their card; the row's logo when none is framed for it. */
  cardLogo: string;
  /** Their company's colour, as `#rrggbb`, for the ribbon on the back of their card. */
  colour: string;
}>;

/** One Meet the Professionals: its term ("Fall 2026"), its room if known, and its speakers in their order. */
export type MtpEdition = Readonly<{ edition: string; room: string | null; speakers: readonly Speaker[] }>;

/** The event a speaker is read against: its term, room, poster (if it has one) and hosts, unread. */
export type EditionEvent = Readonly<{
  edition: string;
  room: string | null;
  posterPath: string | null;
  hosts: readonly unknown[];
}>;

/** Turns paths in each bucket into addresses. */
export type SpeakerUrls = Readonly<{
  headshot: (path: string) => string;
  logo: (path: string) => string;
  photo: (path: string) => string;
  poster: (path: string) => string;
}>;

const text = z.string().trim().min(1);
const optionalText = z
  .string()
  .trim()
  .nullable()
  .transform((value) => value || null);

const EventRowSchema = PlaceRowSchema.extend({
  date: z.iso.date(),
  poster_path: optionalText,
  event_hosts: z.array(z.unknown()),
});

const HostRowSchema = z.object({
  guests: z.object({
    name: text,
    title: text,
    picture_path: text,
    // A broken link only costs that button, never the speaker.
    link_url: z.url().nullable().catch(null),
    companies: z.object({
      name: text,
      colour: z.string().regex(/^#[0-9a-f]{6}$/i),
      logo_path: text,
      card_logo_path: optionalText.optional(),
    }),
    photo_guests: z.array(z.object({ sort_order: z.number(), photos: z.object({ path: text }) })),
  }),
});

/**
 * An events table row, with its hosts, as the edition it is, or null when it can't be one (no date). The hosts are
 * left as they came, for `toSpeaker` to read one at a time.
 */
export function toEditionEvent(row: unknown): EditionEvent | null {
  const parsed = EventRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { date, poster_path, event_hosts } = parsed.data;
  return { edition: termOf(date), room: placeLabel(parsed.data), posterPath: poster_path, hosts: event_hosts };
}

/**
 * One host of the event as a `Speaker`, or null when they can't be one: a host who isn't a guest (a team member),
 * a guest with no company, title or headshot, or no photo at all to put on their print.
 */
export function toSpeaker(host: unknown, event: EditionEvent, urls: SpeakerUrls): Speaker | null {
  const parsed = HostRowSchema.safeParse(host);
  if (!parsed.success) return null;
  const { name, title, picture_path, link_url, companies, photo_guests } = parsed.data.guests;
  const [first] = [...photo_guests].sort((a, b) => a.sort_order - b.sort_order);
  const eventPhoto = first ? urls.photo(first.photos.path) : event.posterPath && urls.poster(event.posterPath);
  if (!eventPhoto) return null;
  const onLinkedIn = link_url !== null && new URL(link_url).hostname.endsWith('linkedin.com');
  return {
    name,
    role: title,
    company: companies.name,
    linkedin: onLinkedIn ? link_url : null,
    website: onLinkedIn ? null : link_url,
    photo: urls.headshot(picture_path),
    eventPhoto,
    logo: urls.logo(companies.logo_path),
    cardLogo: urls.logo(companies.card_logo_path ?? companies.logo_path),
    colour: companies.colour,
  };
}

/** A company the speakers came from: its name, and its logo as framed for the back of a speaker card. */
export type SpeakerCompany = Readonly<{ name: string; logo: string }>;

/** The companies the speakers came from, each once, in the order they first appear. */
export function speakerCompanies(speakers: readonly Speaker[]): readonly SpeakerCompany[] {
  const byName = new Map<string, SpeakerCompany>();
  for (const speaker of speakers) {
    if (!byName.has(speaker.company)) byName.set(speaker.company, { name: speaker.company, logo: speaker.cardLogo });
  }
  return [...byName.values()];
}
