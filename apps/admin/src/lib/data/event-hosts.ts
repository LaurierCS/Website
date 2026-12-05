/**
 * Reading and saving an event's speakers and hosts (`event_hosts`) in Supabase v2, and which events each guest
 * speaks at. Rows are read with the person joined in and checked here, once, so the panels get hosts ready to show.
 */
import { z } from 'zod';
import type { Database } from '../../types/database.types';
import {
  type EventHost,
  type EventHostLink,
  EventHostSchema,
  type HostRef,
  type SpeakerLink,
} from '../../types/event-host';
import { IMPORT_FAILED } from '../csv/csv-import';
import { UnavailableError } from '../server/errors';
import { BUCKETS, publicUrl } from '../server/storage';
import { getSupabase } from '../server/supabase';

type HostInsert = Database['v2']['Tables']['event_hosts']['Insert'];

const v2 = () => getSupabase().schema('v2');

/**
 * Replaces the hosts of every event in `links` with the ones given, all or nothing. Events not in `links` keep
 * theirs.
 * @throws UnavailableError when the import is refused or Supabase can't be reached; nothing is saved then.
 */
export async function importHosts(links: readonly EventHostLink[]): Promise<void> {
  const rows: HostInsert[] = links.map(({ eventId, kind, personId, sortOrder }) => ({
    event_id: eventId,
    team_id: kind === 'team' ? personId : null,
    guest_id: kind === 'guest' ? personId : null,
    sort_order: sortOrder,
  }));
  const { error } = await v2().rpc('import_event_hosts', { rows });
  if (error) throw new UnavailableError(IMPORT_FAILED, { cause: error });
}

// One literal, not joined pieces: supabase-js reads the row's type from this exact text.
const HOST_COLUMNS =
  'team_id, guest_id, team(id, name, role, picture_path), guests(id, name, title, picture_path, companies(name, colour))';

const HostRowSchema = z.object({
  team_id: z.uuid().nullable(),
  guest_id: z.uuid().nullable(),
  team: z
    .object({
      id: z.uuid(),
      name: z.string(),
      role: z.string().nullable(),
      picture_path: z.string().nullable(),
    })
    .nullable(),
  guests: z
    .object({
      id: z.uuid(),
      name: z.string(),
      title: z.string().nullable(),
      picture_path: z.string().nullable(),
      companies: z.object({ name: z.string(), colour: z.string() }).nullable(),
    })
    .nullable(),
});

/**
 * The event's speakers and hosts, in the order the site shows them. Empty when it has none. A row that can't be
 * read (no person, a person who isn't the one the row points at, or one missing their name) is left out and logged,
 * so one bad row can't hide the rest.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listHosts(eventId: string): Promise<readonly EventHost[]> {
  if (!z.uuid().safeParse(eventId).success) return [];
  const { data, error } = await v2().from('event_hosts').select(HOST_COLUMNS).eq('event_id', eventId).order('sort_order');
  if (error) throw new UnavailableError("The event's speakers could not be loaded.", { cause: error });
  return data.flatMap((row) => toHost(row) ?? []);
}

/**
 * Saves the event's speakers and hosts as the list given, in that order: the list is written first, then anyone
 * taken out is removed, so a failure part way never loses someone.
 * @throws UnavailableError when the list could not be saved.
 */
export async function saveHosts(eventId: string, hosts: readonly HostRef[]): Promise<void> {
  const failure = "The event's speakers couldn't be saved.";
  const ids = { guest: [] as string[], team: [] as string[] };
  const rows = { guest: [] as HostInsert[], team: [] as HostInsert[] };
  hosts.forEach(({ kind, personId }, index) => {
    ids[kind].push(personId);
    rows[kind].push({ event_id: eventId, sort_order: index, ...(kind === 'guest' ? { guest_id: personId } : { team_id: personId }) });
  });

  // Each person is on an event at most once, so writing an existing one just moves them to their new place.
  for (const [rowsToWrite, onConflict] of [
    [rows.guest, 'event_id,guest_id'],
    [rows.team, 'event_id,team_id'],
  ] as const) {
    if (rowsToWrite.length === 0) continue;
    const { error } = await v2().from('event_hosts').upsert(rowsToWrite, { onConflict });
    if (error) throw new UnavailableError(failure, { cause: error });
  }

  for (const [column, kept] of [
    ['guest_id', ids.guest],
    ['team_id', ids.team],
  ] as const) {
    const removal = v2().from('event_hosts').delete().eq('event_id', eventId).not(column, 'is', null);
    const { error } = kept.length > 0 ? await removal.not(column, 'in', `(${kept.join(',')})`) : await removal;
    if (error) throw new UnavailableError(failure, { cause: error });
  }
}

const SpeakerLinkRowSchema = z.object({ event_id: z.uuid(), guest_id: z.uuid() });

/**
 * Which guest speaks at which event, for every guest host. Empty when no event has a guest yet.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listSpeakerLinks(): Promise<readonly SpeakerLink[]> {
  const { data, error } = await v2().from('event_hosts').select('event_id, guest_id').not('guest_id', 'is', null);
  if (error) throw new UnavailableError("Who speaks at which event couldn't be loaded.", { cause: error });
  return data.flatMap((row) => {
    const parsed = SpeakerLinkRowSchema.safeParse(row);
    return parsed.success ? [{ eventId: parsed.data.event_id, guestId: parsed.data.guest_id }] : [];
  });
}

/**
 * Sets the events a guest speaks at to `wanted`: adds them to the ones they aren't at yet (at the end of each
 * event's list) and takes them off the rest. It reads where they speak now first, so running it again after a
 * failure picks up where it stopped.
 * @throws UnavailableError when any of it could not be saved.
 */
export async function setGuestEvents(guestId: string, wanted: readonly string[]): Promise<void> {
  const { data, error } = await v2().from('event_hosts').select('event_id').eq('guest_id', guestId);
  if (error) throw new UnavailableError("Their events couldn't be saved.", { cause: error });
  const current = data.map((row) => row.event_id);
  // One at a time: each addition reads the event's last place in the running order to go after it.
  for (const eventId of wanted.filter((id) => !current.includes(id))) await addGuestAtEnd(eventId, guestId);
  const leaving = current.filter((id) => !wanted.includes(id));
  if (leaving.length === 0) return;
  const removed = await v2().from('event_hosts').delete().eq('guest_id', guestId).in('event_id', leaving);
  if (removed.error) throw new UnavailableError("Their events couldn't all be saved.", { cause: removed.error });
}

/** Adds a guest to the end of an event's list of speakers. */
async function addGuestAtEnd(eventId: string, guestId: string): Promise<void> {
  const failure = "Their events couldn't be saved.";
  const { data, error } = await v2()
    .from('event_hosts')
    .select('sort_order')
    .eq('event_id', eventId)
    .order('sort_order', { ascending: false })
    .limit(1);
  if (error) throw new UnavailableError(failure, { cause: error });
  const next = (data[0]?.sort_order ?? -1) + 1;
  const { error: insertError } = await v2().from('event_hosts').insert({ event_id: eventId, guest_id: guestId, sort_order: next });
  if (insertError) throw new UnavailableError(failure, { cause: insertError });
}

function toHost(row: unknown): EventHost | null {
  const parsed = HostRowSchema.safeParse(row);
  const host = parsed.success ? hostFrom(parsed.data) : null;
  const checked = host ? EventHostSchema.safeParse(host) : null;
  if (checked?.success) return checked.data;
  console.warn('event_hosts.row_skipped', { problem: parsed.success ? 'person' : 'columns' });
  return null;
}

/** The person the row points at: its guest or its team member, whichever it names, and only that one. */
function hostFrom({ team_id, guest_id, team, guests: guest }: z.infer<typeof HostRowSchema>): EventHost | null {
  if (guest_id && !team_id && guest?.id === guest_id) {
    return {
      kind: 'guest',
      personId: guest.id,
      name: guest.name,
      subtitle: [guest.title, guest.companies?.name].filter(Boolean).join(' · ') || null,
      pictureUrl: guest.picture_path ? publicUrl(BUCKETS.guests, guest.picture_path) : null,
      colour: guest.companies?.colour ?? null,
    };
  }
  if (team_id && !guest_id && team?.id === team_id) {
    return {
      kind: 'team',
      personId: team.id,
      name: team.name,
      subtitle: team.role,
      pictureUrl: team.picture_path ? publicUrl(BUCKETS.team, team.picture_path) : null,
      colour: null,
    };
  }
  return null;
}
