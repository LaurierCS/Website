/**
 * Checking in at an event (lauriercs.org/checkin), as the page sees it. The page never reads the database: it asks
 * the `checkin` Edge Function whether check-in is open and sends it each check-in, and reads every answer through
 * the schemas here, where it enters. The function decides; the username rules here only let the form say what's
 * wrong before sending.
 */
import { z } from 'zod';
import { clubClock, clubToday, dayOfMonth, longDate, monthName, sentenceTime, weekdayName } from './dates';
import { placeLabel } from './places';

/** The email domains a Laurier student or staff member checks in with; the first is the default. */
export const LAURIER_DOMAINS = ['mylaurier.ca', 'wlu.ca'] as const;
export type LaurierDomain = (typeof LAURIER_DOMAINS)[number];

/** A student username is 4 letters and 4 digits (`smit1234`); a staff username is letters, digits and dots. */
const USERNAME_RULES: Readonly<Record<LaurierDomain, RegExp>> = {
  'mylaurier.ca': /^[a-z]{4}[0-9]{4}$/,
  'wlu.ca': /^[a-z0-9.]+$/,
};

/** A code is 4 letters. Which letters is the function's business: a code with a wrong one is just wrong. */
const CODE_SHAPE = /^[a-z]{4}$/i;

export function isLaurierDomain(value: unknown): value is LaurierDomain {
  return LAURIER_DOMAINS.some((domain) => domain === value);
}

/** Whether `username` (as typed, in any case) is a username on `domain`. */
export function isUsername(domain: LaurierDomain, username: string): boolean {
  return USERNAME_RULES[domain].test(username.trim().toLowerCase());
}

/** The code from a QR code's link (`?p=KQRT`), in capitals, or null when the link has none that could be one. */
export function codeFromLink(value: string | null): string | null {
  const code = value?.trim() ?? '';
  return CODE_SHAPE.test(code) ? code.toUpperCase() : null;
}

export function isCodeShaped(value: string): boolean {
  return CODE_SHAPE.test(value.trim());
}

/** The Edge Function's address, from the Supabase project's (`https://<ref>.supabase.co`). */
export function checkinEndpoint(supabaseUrl: string): string {
  return new URL('/functions/v1/checkin', supabaseUrl).toString();
}

/** The event whose check-in is open, as its guest list shows it. Never its code: the function keeps that. */
const OpenEventSchema = z.object({
  title: z.string().min(1),
  date: z.iso.date(),
  format: z.enum(['in_person', 'online']),
  buildingCode: z.string().nullable(),
  room: z.string().nullable(),
  /** How many are on its list so far. */
  attendance: z.number().int().min(0),
});
export type OpenEvent = Readonly<z.infer<typeof OpenEventSchema>>;

/** The event coming up while check-in is closed: when its check-in opens, and its page's slug once it has one. */
const NextEventSchema = z.object({
  title: z.string().min(1),
  opensAt: z.iso.datetime({ offset: true }),
  // Missing reads as none, so the page still loads while the function is older than the site.
  slug: z.string().min(1).nullable().default(null),
});

const CheckinStatusSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('open'), event: OpenEventSchema }),
  z.object({ state: z.literal('closed'), next: NextEventSchema.nullable() }),
]);

/** Open for an event, or closed, with the next event and when its check-in opens when there is one. */
export type CheckinStatus = Readonly<z.infer<typeof CheckinStatusSchema>>;

export function parseCheckinStatus(body: unknown): CheckinStatus | null {
  const parsed = CheckinStatusSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

const SubmitReplySchema = z.union([
  // Their line on the guest list (1 for the first in) and when they got on it, the first time if they came back.
  z.object({
    result: z.enum(['saved', 'already']),
    feedbackKey: z.string().min(1).optional(),
    listNumber: z.number().int().min(1),
    checkedInAt: z.iso.datetime({ offset: true }),
  }),
  z.object({ result: z.enum(['wrong_code', 'closed', 'slow_down']) }),
  z.object({ result: z.literal('redirect'), url: z.url({ protocol: /^https$/ }) }),
]);

/**
 * What happened to a check-in: the function's answer, or `failed` when it couldn't be reached or answered with
 * something else (an outage, or input it refused, which the form's own checks should make impossible).
 */
export type SubmitOutcome = Readonly<z.infer<typeof SubmitReplySchema>> | Readonly<{ result: 'failed' }>;

/** One check-in as the form sends it. */
export type CheckinRequest = Readonly<{
  code: string;
  firstName: string;
  lastName: string;
  username: string;
  domain: LaurierDomain;
  source: 'qr' | 'typed';
}>;

/** Sends a check-in to the function. Never throws: anything that goes wrong on the way is `failed`. */
export async function submitCheckin(endpoint: string, request: CheckinRequest): Promise<SubmitOutcome> {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'submit', ...request }),
    });
    // 429 (slow down) carries its answer like a 200 does; anything else that isn't 200 is a failure.
    if (response.status !== 200 && response.status !== 429) return { result: 'failed' };
    const parsed = SubmitReplySchema.safeParse(await response.json());
    return parsed.success ? parsed.data : { result: 'failed' };
  } catch {
    return { result: 'failed' };
  }
}

/** The guest list's heading line for an event: "Fri, Dec 5", and its place when it has one ("Fri, Dec 5 · BA201"). */
export function guestListWhen(event: Pick<OpenEvent, 'date' | 'format' | 'buildingCode' | 'room'>): string {
  const day = `${weekdayName(event.date)}, ${monthName(event.date)} ${dayOfMonth(event.date)}`;
  const place = placeLabel({ format: event.format, building_code: event.buildingCode, room: event.room });
  return place ? `${day} · ${place}` : day;
}

/** "7:02 PM": when someone checked in, in Toronto. */
export function checkedInTime(checkedInAt: string): string {
  return sentenceTime(clubClock(new Date(checkedInAt)));
}

/** When check-in opens, the way the page says it: "6:45 PM" today, or "Thursday 10 December at 6:45 PM". */
export function opensAtText(opensAt: string, now: Date = new Date()): Readonly<{ today: boolean; text: string }> {
  const moment = new Date(opensAt);
  const time = sentenceTime(clubClock(moment));
  const day = clubToday(moment);
  return day === clubToday(now) ? { today: true, text: time } : { today: false, text: `${longDate(day)} at ${time}` };
}

/**
 * The check-in this device made: which event, by its title and day (all the page knows of it), and their line on
 * its list, so coming back to the page shows they're on it instead of the form.
 */
const OnListSchema = z.object({
  feedbackKey: z.string().min(1).optional(),
  title: z.string(),
  date: z.iso.date(),
  listNumber: z.number().int().min(1),
  checkedInAt: z.iso.datetime({ offset: true }),
});
export type RememberedLine = Readonly<z.infer<typeof OnListSchema>>;

/** What the form remembers on this device after a check-in works, to fill in next time. */
const RememberedSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  username: z.string(),
  domain: z.enum(LAURIER_DOMAINS),
  onList: OnListSchema.optional(),
});
export type Remembered = Readonly<z.infer<typeof RememberedSchema>>;

/** Their line on `event`'s list when this device checked them in to it, or null. */
export function rememberedLine(
  saved: Remembered | null,
  event: Readonly<{ title: string; date: string }>,
): RememberedLine | null {
  const line = saved?.onList;
  return line && line.title === event.title && line.date === event.date ? line : null;
}

export const REMEMBERED_KEY = 'lcs-checkin';

/** What `storage` remembers, or null when it has nothing usable (or can't be read, like in a private window). */
export function readRemembered(storage: Storage | null): Remembered | null {
  try {
    const saved = storage?.getItem(REMEMBERED_KEY);
    if (!saved) return null;
    const parsed = RememberedSchema.safeParse(JSON.parse(saved));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Remembers `details`, or forgets them with null. A browser that refuses storage simply doesn't remember. */
export function writeRemembered(storage: Storage | null, details: Remembered | null): void {
  try {
    if (details) storage?.setItem(REMEMBERED_KEY, JSON.stringify(details));
    else storage?.removeItem(REMEMBERED_KEY);
  } catch {
    // Nothing to do: remembering is a convenience.
  }
}

/** Drops a feedback key the function no longer knows, keeping the rest of the remembered check-in. */
export function forgetFeedbackKey(storage: Storage | null, key: string): void {
  const saved = readRemembered(storage);
  if (!saved?.onList || saved.onList.feedbackKey !== key) return;
  const { title, date, listNumber, checkedInAt } = saved.onList;
  writeRemembered(storage, { ...saved, onList: { title, date, listNumber, checkedInAt } });
}
