/**
 * Reading, adding, removing and importing the people who came to an event, in Supabase v2, and watching the list
 * change live as people check in. Rows are checked and turned into `Attendee`s here, once, so pages get typed
 * data. Only admins can read or change the list.
 */
import { z } from 'zod';
import {
  type Attendee,
  type AttendeeFields,
  AttendeeSchema,
  emailOf,
  type ImportedAttendee,
} from '../../types/attendance';
import { IMPORT_FAILED } from '../csv/csv-import';
import { ConflictError, UnavailableError } from '../server/errors';
import { getSupabase } from '../server/supabase';

const COLUMNS = 'id, event_id, first_name, last_name, email, answers, source, added_by, created_at';

// Postgres' code for a broken unique rule. On attendance it is one check-in per email per event.
const UNIQUE_VIOLATION = '23505';

const v2 = () => getSupabase().schema('v2');

const AttendeeRowSchema = z.object({
  id: z.string(),
  event_id: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  email: z.string(),
  answers: z.unknown(),
  source: z.string(),
  added_by: z.string().nullable(),
  created_at: z.string(),
});

const ImportCountsSchema = z.array(z.object({ added: z.number().int(), skipped: z.number().int() })).length(1);

/** How many people an import added, and how many it skipped because they were already on the list. */
export type ImportCounts = Readonly<{ added: number; skipped: number }>;

/**
 * Everyone on an event's list, latest first. Empty when nobody has checked in. A row that doesn't fit `Attendee`
 * is left out and logged, so one bad row can't hide everyone else.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listAttendance(eventId: string): Promise<readonly Attendee[]> {
  if (!z.uuid().safeParse(eventId).success) return [];
  const { data, error } = await v2()
    .from('event_attendance')
    .select(COLUMNS)
    .eq('event_id', eventId)
    .order('created_at', { ascending: false });
  if (error) throw new UnavailableError('The list of who came could not be loaded.', { cause: error });
  return data.flatMap((row) => toAttendee(row) ?? []);
}

/**
 * Adds someone to an event's list by hand, recorded as added by `addedBy` (the admin's name as the admin shows it).
 * @throws ConflictError when they are already on the list.
 * @throws UnavailableError when they could not be added.
 */
export async function addAttendee(eventId: string, fields: AttendeeFields, addedBy: string): Promise<void> {
  const email = emailOf(fields);
  const { data, error } = await v2()
    .from('event_attendance')
    .insert({
      event_id: eventId,
      first_name: fields.firstName,
      last_name: fields.lastName,
      email,
      source: 'manual',
      added_by: addedBy,
    })
    .select('id');
  if (error?.code === UNIQUE_VIOLATION) {
    throw new ConflictError(`${email} is already checked in.`, 'username', { cause: error });
  }
  if (error || !data || data.length === 0) {
    throw new UnavailableError(`${fields.firstName} ${fields.lastName} couldn't be added.`, { cause: error });
  }
}

/**
 * Takes someone off an event's list.
 * @throws UnavailableError when they could not be removed (Supabase down, or the delete was refused).
 */
export async function removeAttendee(attendee: Attendee): Promise<void> {
  const { data, error } = await v2().from('event_attendance').delete().eq('id', attendee.id).select('id');
  if (error || !data || data.length === 0) {
    throw new UnavailableError(`${attendee.firstName} ${attendee.lastName} couldn't be removed.`, { cause: error });
  }
}

/**
 * Adds the people from a checked CSV file to an event's list, all or nothing. People already on it are skipped,
 * not changed.
 * @throws UnavailableError when nothing could be saved (Supabase down, or the import refused).
 */
export async function importAttendance(eventId: string, people: readonly ImportedAttendee[]): Promise<ImportCounts> {
  const { data, error } = await v2().rpc('import_attendance', {
    event_id: eventId,
    rows: people.map(({ firstName, lastName, email, answers }) => ({
      first_name: firstName,
      last_name: lastName,
      email,
      answers,
    })),
  });
  const counts = ImportCountsSchema.safeParse(data);
  if (error || !counts.success) throw new UnavailableError(IMPORT_FAILED, { cause: error ?? counts.error });
  return counts.data[0]!;
}

/**
 * Calls `onChange` whenever someone is added to or taken off an event's list, by anyone, until the returned
 * function is called. Realtime can't narrow removals down to one event, so a removal on any event calls it too;
 * removals are rare, and the list is only read again.
 */
export function watchAttendance(eventId: string, onChange: () => void): () => void {
  const supabase = getSupabase();
  const table = { schema: 'v2', table: 'event_attendance' };
  const channel = supabase
    .channel(`event-attendance-${eventId}`)
    .on('postgres_changes', { event: 'INSERT', ...table, filter: `event_id=eq.${eventId}` }, onChange)
    .on('postgres_changes', { event: 'DELETE', ...table }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

function toAttendee(row: unknown): Attendee | null {
  const columns = AttendeeRowSchema.safeParse(row);
  const parsed = columns.success
    ? AttendeeSchema.safeParse({
        id: columns.data.id,
        eventId: columns.data.event_id,
        firstName: columns.data.first_name,
        lastName: columns.data.last_name,
        email: columns.data.email,
        answers: columns.data.answers,
        source: columns.data.source,
        addedBy: columns.data.added_by,
        createdAt: columns.data.created_at,
      })
    : columns;
  if (parsed.success) return parsed.data;
  const id = typeof row === 'object' && row !== null && 'id' in row ? row.id : undefined;
  const problems = parsed.error.issues.map((issue) => issue.path.join('.'));
  console.warn('event_attendance.row_skipped', { id, problems });
  return null;
}
