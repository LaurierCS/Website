/**
 * One event's own page (`/events/<slug>`): the event row with its topics, partners, speakers, resources and last
 * time, checked here, once, and turned into what the page shows. Everything the page works out (the meeting
 * platform, the colours, who the speakers work for, how far away it is) is worked out here, so the page only lays
 * it out.
 */
import { z } from 'zod';
import type { ClockTime, IsoDate } from './dates';
import { chosenPhotos, type EventPhoto, PHOTO_COLUMNS, PhotoRowSchema } from './event-photos';
import { renderDescription } from './markdown';
import { PLACE_COLUMNS, PlaceRowSchema, placeLabel } from './places';
import { EVENT_CATEGORIES, type EventCategory } from './posters';

export const EVENT_HIGHLIGHTS = ['food', 'snacks', 'drinks', 'speaker_series'] as const;
export type EventHighlight = (typeof EVENT_HIGHLIGHTS)[number];

export const DOCUMENT_KINDS = ['practice_exam', 'slides', 'recording', 'navigator', 'form', 'website', 'other'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** The apps an online event can be on. Anything else is "other". */
export const MEETING_PLATFORMS = ['zoom', 'meet', 'other'] as const;
export type MeetingPlatform = (typeof MEETING_PLATFORMS)[number];

/** Turns paths in each bucket into addresses. */
export type EventPageUrls = Readonly<{
  poster: (path: string) => string;
  document: (path: string) => string;
  headshot: (path: string) => string;
  logo: (path: string) => string;
  photo: (path: string) => string;
}>;

/** One of the event's colours: the colour for a `style`, and which text reads on it. */
export type PageColour = Readonly<{ colour: string; text: 'dark' | 'light' }>;

export type EventPlace =
  | Readonly<{ kind: 'online'; meetingUrl: string | null; platform: MeetingPlatform | null }>
  | Readonly<{ kind: 'in_person'; label: string | null; building: string | null; room: string | null }>;

/**
 * A company or club. `logoUrl` is its round logo, for small chips; `wideLogoUrl` is its logo framed wide for a
 * speaker's card, or the round one when it has no wide one. `link` is its own page (Instagram, Linktree, a
 * website), when it has one.
 */
export type PageCompany = Readonly<{
  name: string;
  colour: string;
  logoUrl: string | null;
  wideLogoUrl: string | null;
  link: string | null;
}>;

export type PageSpeaker = Readonly<{
  name: string;
  role: string | null;
  photoUrl: string | null;
  link: string | null;
  company: PageCompany | null;
}>;

export type EventPage = Readonly<{
  slug: string;
  title: string;
  category: EventCategory;
  date: IsoDate;
  startTime: ClockTime | null;
  endTime: ClockTime | null;
  place: EventPlace;
  streamUrl: string | null;
  highlights: readonly EventHighlight[];
  dressCode: string | null;
  /**
   * The event's two colours, and `onDark`: one of them that reads on the dark page (the main one if it is light
   * enough, else the second, else LCS yellow), for accents like "Starts in 2 days".
   */
  palette: Readonly<{ primary: PageColour; secondary: PageColour; onDark: string }>;
  posterUrl: string | null;
  /** The description as typed (limited Markdown), for places that need plain text, like a calendar file. */
  description: string | null;
  /** The description as safe HTML, or null when there is none. */
  descriptionHtml: string | null;
  topics: readonly Readonly<{ text: string; icon: string | null }>[];
  partners: readonly PageCompany[];
  speakers: readonly PageSpeaker[];
  /** The companies the speakers come from, once each, for "Speakers from"; empty with fewer than two speakers. */
  speakersFrom: readonly PageCompany[];
  resources: readonly Readonly<{ title: string; kind: DocumentKind; url: string }>[];
  /** The photos chosen for the event's page, in order; empty until an exec picks some. */
  photos: readonly EventPhoto[];
  /** The latest earlier event this one follows on from, if any, with its chosen photos. */
  lastTime: LastTime | null;
}>;

export type LastTime = Readonly<{ slug: string; title: string; date: IsoDate; photos: readonly EventPhoto[] }>;

/** How many photos the bottom of the page previews; the rest are on the photos page. */
export const PREVIEWED_PHOTOS = 3;

/**
 * The photos at the bottom of the page: whose they are (this event's, or last time's), the first few to preview,
 * and how many there are in all, for "See all N photos".
 */
export type PhotoSection = Readonly<{
  kind: 'this' | 'last';
  slug: string;
  title: string;
  date: IsoDate;
  preview: readonly EventPhoto[];
  count: number;
}>;

/**
 * The photos for the bottom of the page. Once the event has happened (its day has come, in Toronto) and has photos,
 * they're its own; otherwise last time's, when it has some; otherwise there's no photo section.
 */
export function photoSection(event: Pick<EventPage, 'slug' | 'title' | 'date' | 'photos' | 'lastTime'>, today: IsoDate): PhotoSection | null {
  // Dates are YYYY-MM-DD, so comparing the text compares the days.
  const from = event.date <= today && event.photos.length > 0 ? { kind: 'this' as const, ...event } : null;
  const last = event.lastTime && event.lastTime.photos.length > 0 ? { kind: 'last' as const, ...event.lastTime } : null;
  const shown = from ?? last;
  if (!shown) return null;
  const { kind, slug, title, date, photos } = shown;
  return { kind, slug, title, date, preview: photos.slice(0, PREVIEWED_PHOTOS), count: photos.length };
}

/** Everything `toEventPage` reads, as one select with the event's lists inside. */
export const EVENT_PAGE_COLUMNS = `slug, title, description, date, start_time, end_time, category, ${PLACE_COLUMNS},
  meeting_url, stream_url, highlights, dress_code, primary_colour, secondary_colour, poster_path,
  buildings(name),
  ${PHOTO_COLUMNS},
  event_topics(text, icon, sort_order),
  event_partners(sort_order, companies(name, colour, logo_path, card_logo_path, link)),
  event_documents(title, kind, path, url, sort_order),
  event_hosts(sort_order, guests(name, title, picture_path, link_url, companies(name, colour, logo_path, card_logo_path, link))),
  event_related!event_related_event_id_fkey(sort_order,
    related:events!event_related_related_id_fkey(slug, title, date, ${PHOTO_COLUMNS}))`;

const optionalText = z
  .string()
  .trim()
  .nullable()
  .transform((value) => value || null);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const time = z
  .string()
  .regex(/^\d{2}:\d{2}/)
  .nullable()
  .transform((value) => value?.slice(0, 5) ?? null);

const CompanyRowSchema = z.object({
  name: z.string().trim().min(1),
  colour: hex,
  logo_path: optionalText,
  card_logo_path: optionalText,
  link: z.url().nullable().catch(null),
});

const EventPageRowSchema = PlaceRowSchema.extend({
  slug: z.string().min(1),
  title: z.string().trim().min(1),
  description: optionalText,
  date: z.iso.date(),
  start_time: time,
  end_time: time,
  category: z.enum(EVENT_CATEGORIES),
  meeting_url: z.url().nullable().catch(null),
  stream_url: z.url().nullable().catch(null),
  highlights: z.array(z.enum(EVENT_HIGHLIGHTS)),
  dress_code: optionalText,
  primary_colour: hex.nullable(),
  secondary_colour: hex.nullable(),
  poster_path: optionalText,
  buildings: z.object({ name: z.string() }).nullable(),
  photos: z.array(PhotoRowSchema),
  event_topics: z.array(z.object({ text: z.string().trim().min(1), icon: z.string().nullable(), sort_order: z.number() })),
  event_partners: z.array(z.object({ sort_order: z.number(), companies: CompanyRowSchema })),
  event_documents: z.array(
    z.object({ title: z.string().trim().min(1), kind: z.enum(DOCUMENT_KINDS), path: optionalText, url: optionalText, sort_order: z.number() }),
  ),
  event_hosts: z.array(
    z.object({
      sort_order: z.number(),
      // A team member hosting has no guest row; only guests are shown as speakers.
      guests: z
        .object({
          name: z.string().trim().min(1),
          title: optionalText,
          picture_path: optionalText,
          link_url: z.url().nullable().catch(null),
          companies: CompanyRowSchema.nullable(),
        })
        .nullable(),
    }),
  ),
  event_related: z.array(
    z.object({
      sort_order: z.number(),
      related: z.object({
        slug: z.string().min(1),
        title: z.string(),
        date: z.iso.date(),
        photos: z.array(PhotoRowSchema),
      }),
    }),
  ),
});

const bySortOrder = <T extends { sort_order: number }>(rows: readonly T[]): readonly T[] =>
  rows.toSorted((a, b) => a.sort_order - b.sort_order);

/**
 * An event row (with its lists, `EVENT_PAGE_COLUMNS`) as the page it is, or null when it can't be read. A list
 * item that can't be read takes the whole page with it, since a page missing a speaker or a resource would be
 * wrong rather than empty.
 */
export function toEventPage(row: unknown, urls: EventPageUrls): EventPage | null {
  const parsed = EventPageRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const event = parsed.data;
  const speakers = bySortOrder(event.event_hosts).flatMap(({ guests }) => (guests ? [toSpeaker(guests, urls)] : []));
  return {
    slug: event.slug,
    title: event.title,
    category: event.category,
    date: event.date,
    startTime: event.start_time,
    endTime: event.end_time,
    place:
      event.format === 'online'
        ? { kind: 'online', meetingUrl: event.meeting_url, platform: event.meeting_url ? platformOf(event.meeting_url) : null }
        : { kind: 'in_person', label: placeLabel(event), building: event.buildings?.name ?? null, room: event.room },
    streamUrl: event.stream_url,
    highlights: event.highlights,
    dressCode: event.dress_code,
    palette: paletteOf(event.primary_colour, event.secondary_colour),
    posterUrl: event.poster_path ? urls.poster(event.poster_path) : null,
    description: event.description,
    descriptionHtml: event.description ? renderDescription(event.description) : null,
    topics: bySortOrder(event.event_topics).map(({ text, icon }) => ({ text, icon })),
    partners: bySortOrder(event.event_partners).map(({ companies }) => toCompany(companies, urls)),
    speakers,
    speakersFrom: speakers.length < 2 ? [] : uniqueCompanies(speakers),
    resources: bySortOrder(event.event_documents).flatMap(({ title, kind, path, url }) => {
      const address = path ? urls.document(path) : url;
      return address ? [{ title, kind, url: address }] : [];
    }),
    photos: chosenPhotos(event.photos, event.title, urls.photo),
    lastTime: lastTimeOf(event.date, event.event_related.map(({ related }) => related), urls),
  };
}

/** Which app a meeting link opens, from its address: Zoom, Google Meet, or something else. */
export function platformOf(meetingUrl: string): MeetingPlatform {
  const host = new URL(meetingUrl).hostname;
  if (host === 'zoom.us' || host.endsWith('.zoom.us')) return 'zoom';
  if (host === 'meet.google.com') return 'meet';
  return 'other';
}

const ACCENTS = { yellow: 'var(--yellow)', pink: 'var(--pink)' } as const;

/**
 * One of the event's colours: the one an exec picked, with dark or white text by contrast, or the LCS default
 * accent (yellow and pink, both light, so dark text).
 */
export function pageColour(picked: string | null, fallback: keyof typeof ACCENTS): PageColour {
  return picked === null ? { colour: ACCENTS[fallback], text: 'dark' } : { colour: picked.toLowerCase(), text: textOn(picked) };
}

function paletteOf(primaryHex: string | null, secondaryHex: string | null): EventPage['palette'] {
  const primary = pageColour(primaryHex, 'yellow');
  const secondary = pageColour(secondaryHex, 'pink');
  // A colour that takes dark text is light, so it reads on the dark page too.
  const onDark = [primary, secondary].find((colour) => colour.text === 'dark')?.colour ?? ACCENTS.yellow;
  return { primary, secondary, onDark };
}

/** Dark or white text on a `#rrggbb` colour, whichever has more contrast (WCAG relative luminance). */
export function textOn(hex: string): 'dark' | 'light' {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const [red = 0, green = 0, blue = 0] = channels.map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  // Dark text wins from a luminance of about 0.18 up, where the two contrasts are equal.
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.179 ? 'dark' : 'light';
}

/** How far away the event is, for "At a glance". */
export type Countdown = Readonly<{ kind: 'past' } | { kind: 'today' } | { kind: 'days'; days: number }>;

/** Whole days from `today` to the event's day, both in Toronto. */
export function countdown(date: IsoDate, today: IsoDate): Countdown {
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  if (days < 0) return { kind: 'past' };
  return days === 0 ? { kind: 'today' } : { kind: 'days', days };
}

type GuestRow = NonNullable<z.infer<typeof EventPageRowSchema>['event_hosts'][number]['guests']>;

function toSpeaker(guest: GuestRow, urls: EventPageUrls): PageSpeaker {
  return {
    name: guest.name,
    role: guest.title,
    photoUrl: guest.picture_path ? urls.headshot(guest.picture_path) : null,
    link: guest.link_url,
    company: guest.companies ? toCompany(guest.companies, urls) : null,
  };
}

function toCompany(company: z.infer<typeof CompanyRowSchema>, urls: EventPageUrls): PageCompany {
  const wide = company.card_logo_path ?? company.logo_path;
  return {
    name: company.name,
    colour: company.colour,
    logoUrl: company.logo_path ? urls.logo(company.logo_path) : null,
    wideLogoUrl: wide ? urls.logo(wide) : null,
    link: company.link,
  };
}

function uniqueCompanies(speakers: readonly PageSpeaker[]): readonly PageCompany[] {
  const byName = new Map(speakers.flatMap(({ company }) => (company ? [[company.name, company] as const] : [])));
  return [...byName.values()];
}

type RelatedRow = z.infer<typeof EventPageRowSchema>['event_related'][number]['related'];

/** The most recent linked event before this one, with its chosen photos. */
function lastTimeOf(date: IsoDate, related: readonly RelatedRow[], urls: EventPageUrls): LastTime | null {
  // Dates are YYYY-MM-DD, so comparing the text compares the days.
  const latest = related.filter((other) => other.date < date).toSorted((a, b) => b.date.localeCompare(a.date))[0];
  if (!latest) return null;
  return { slug: latest.slug, title: latest.title, date: latest.date, photos: chosenPhotos(latest.photos, latest.title, urls.photo) };
}
