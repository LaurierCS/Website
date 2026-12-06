/**
 * Reading and changing an event's check-in in Supabase v2: whether it is on, its code, its Google Form, when it is
 * open, and which event check-in is about right now. Rows are checked here, once, so pages get typed data. The
 * settings are only readable by admins, so the code never reaches the public site.
 */
import { z } from 'zod';
import {
  CHECKIN_CODE_LENGTH,
  CHECKIN_CODE_LETTERS,
  type CheckinEvent,
  CheckinEventSchema,
  CheckinSettingsSchema,
  type CheckinWindow,
  CheckinWindowSchema,
  type EventCheckin,
  NO_CHECKIN,
} from '../../types/attendance';
import type { Database } from '../../types/database.types';
import { UnavailableError } from '../server/errors';
import { getSupabase } from '../server/supabase';

type CheckinUpdate = Omit<Database['v2']['Tables']['event_checkin']['Insert'], 'event_id'>;

const v2 = () => getSupabase().schema('v2');

// The window is a field the database works out on each event (`checkin_window`); the settings are joined on.
const CHECKIN_COLUMNS = 'checkin_window, event_checkin(enabled, code, form_url)';

const CheckinRowSchema = z.object({
  checkin_window: z.string().nullable(),
  event_checkin: z
    .object({ enabled: z.boolean(), code: z.string().nullable(), form_url: z.string().nullable() })
    .nullable(),
});

const CheckinEventRowSchema = z.object({
  event_id: z.string(),
  title: z.string(),
  enabled: z.boolean(),
  state: z.string(),
  opens_at: z.string().nullable(),
  closes_at: z.string().nullable(),
});

/**
 * One event's check-in settings and when it is open, or null when there is no such event. An event that never had
 * check-in set up is off, with no code.
 * @throws UnavailableError when Supabase cannot be reached, or the saved settings can't be read.
 */
export async function getEventCheckin(eventId: string): Promise<EventCheckin | null> {
  if (!z.uuid().safeParse(eventId).success) return null;
  const { data, error } = await v2().from('events').select(CHECKIN_COLUMNS).eq('id', eventId).maybeSingle();
  if (error) throw new UnavailableError("This event's check-in couldn't be loaded.", { cause: error });
  if (!data) return null;

  const row = CheckinRowSchema.safeParse(data);
  const saved = row.success ? row.data.event_checkin : null;
  const settings = CheckinSettingsSchema.safeParse(
    saved ? { enabled: saved.enabled, code: saved.code, formUrl: saved.form_url } : NO_CHECKIN,
  );
  const window = row.success ? windowFrom(row.data.checkin_window) : undefined;
  if (!settings.success || window === undefined) {
    const message = "This event's check-in has saved data the admin can't read. It needs fixing in Supabase.";
    throw new UnavailableError(message);
  }
  return { settings: settings.data, window };
}

/**
 * Turns check-in on or off. Turning it on for an event with no code yet makes one, so it can never be open with
 * nothing to show.
 * @throws UnavailableError when it could not be saved.
 */
export async function setCheckinEnabled(eventId: string, on: boolean, currentCode: string | null): Promise<void> {
  const code = on && currentCode === null ? { code: makeCheckinCode() } : {};
  const failure = on ? "Check-in couldn't be turned on." : "Check-in couldn't be turned off.";
  await saveCheckin(eventId, { enabled: on, ...code }, failure);
}

/**
 * Replaces an event's code with a new one, so the old code and its QR code stop working.
 * @returns The new code.
 * @throws UnavailableError when it could not be saved; the old code still works then.
 */
export async function newCheckinCode(eventId: string): Promise<string> {
  const code = makeCheckinCode();
  await saveCheckin(eventId, { code }, "A new code couldn't be made, so the current one still works.");
  return code;
}

/**
 * Sets the Google Form people are sent to after entering the code, or null to check them in here again.
 * @throws UnavailableError when it could not be saved.
 */
export async function setCheckinFormUrl(eventId: string, url: string | null): Promise<void> {
  await saveCheckin(eventId, { form_url: url }, "The Google Form link couldn't be saved.");
}

/**
 * The event check-in is about right now: the one that is open, or else the next one coming up. Null when nothing
 * is coming up.
 * @throws UnavailableError when Supabase cannot be reached, or sends back something the admin can't read.
 */
export async function getCheckinEvent(): Promise<CheckinEvent | null> {
  const { data, error } = await v2().rpc('checkin_event');
  if (error) throw new UnavailableError("Today's check-in couldn't be loaded.", { cause: error });
  const row = z.array(CheckinEventRowSchema).max(1).safeParse(data);
  if (!row.success) throw new UnavailableError("Today's check-in couldn't be read.", { cause: row.error });
  const first = row.data[0];
  if (!first) return null;
  const parsed = CheckinEventSchema.safeParse({
    eventId: first.event_id,
    title: first.title,
    enabled: first.enabled,
    state: first.state,
    opensAt: first.opens_at,
    closesAt: first.closes_at,
  });
  if (!parsed.success) throw new UnavailableError("Today's check-in couldn't be read.", { cause: parsed.error });
  return parsed.data;
}

/**
 * A new random code: 4 letters from `CHECKIN_CODE_LETTERS`, picked with the browser's secure random numbers.
 * Bytes past the last whole run of letters are thrown away, so every letter is equally likely.
 */
export function makeCheckinCode(
  randomBytes: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array = (bytes) => crypto.getRandomValues(bytes),
): string {
  const letters = CHECKIN_CODE_LETTERS.length;
  const usable = 256 - (256 % letters);
  let code = '';
  while (code.length < CHECKIN_CODE_LENGTH) {
    for (const byte of randomBytes(new Uint8Array(CHECKIN_CODE_LENGTH * 2))) {
      if (byte < usable && code.length < CHECKIN_CODE_LENGTH) code += CHECKIN_CODE_LETTERS[byte % letters];
    }
  }
  return code;
}

/**
 * Saves the given settings on an event's check-in row, making the row when it has none; settings not given stay
 * as they were. RLS refuses a write by saving no row, so that counts as a failure too.
 */
async function saveCheckin(eventId: string, changes: CheckinUpdate, failure: string): Promise<void> {
  const { data, error } = await v2()
    .from('event_checkin')
    .upsert({ event_id: eventId, ...changes }, { onConflict: 'event_id' })
    .select('event_id');
  if (error || !data || data.length === 0) throw new UnavailableError(failure, { cause: error });
}

/**
 * The window from how Postgres writes a time range, like `["2026-12-10 23:45:00+00","2026-12-11 02:00:00+00")`,
 * as ISO times. Null for an empty range (no start time) or none; undefined when it can't be read.
 */
function windowFrom(range: string | null): CheckinWindow | null | undefined {
  if (range === null || range === 'empty') return null;
  const ends = /^[[(]"?([^",]+)"?,"?([^",]+)"?[)\]]$/.exec(range);
  if (!ends) return undefined;
  const parsed = CheckinWindowSchema.safeParse({ opensAt: isoTime(ends[1]!), closesAt: isoTime(ends[2]!) });
  return parsed.success ? parsed.data : undefined;
}

/** `2026-12-10 23:45:00+00` as `2026-12-10T23:45:00+00:00`. */
function isoTime(text: string): string {
  return text.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00');
}
