/** Reading and saving event hosts in Supabase v2. */
import { z } from 'zod';
import type { Database } from '../../types/database.types';
import { type HostCard, HostCardSchema, type HostFields, type SpeakerLink } from '../../types/event-host';
import { UnavailableError } from '../server/errors';
import { BUCKETS, publicUrl } from '../server/storage';
import { getSupabase } from '../server/supabase';

type HostInsert = Database['v2']['Tables']['event_hosts']['Insert'];

const HOST_COLUMNS = `
  id, event_id, team_id, guest_id, sort_order,
  team(id, name, role, picture_path, is_public),
  guests(id, name, title, picture_path, companies(name, colour, logo_path))
`;

const HostRowSchema = z.object({
  id: z.uuid(),
  event_id: z.uuid(),
  team_id: z.uuid().nullable(),
  guest_id: z.uuid().nullable(),
  sort_order: z.number().int().nonnegative(),
  team: z
    .object({ id: z.uuid(), name: z.string(), role: z.string().nullable(), picture_path: z.string().nullable(), is_public: z.boolean() })
    .nullable(),
  guests: z
    .object({
      id: z.uuid(),
      name: z.string(),
      title: z.string().nullable(),
      picture_path: z.string().nullable(),
      companies: z.object({ name: z.string(), colour: z.string(), logo_path: z.string().nullable() }).nullable(),
    })
    .nullable(),
});

const SpeakerLinkRowSchema = z.object({ event_id: z.uuid(), guest_id: z.uuid() });
const v2 = () => getSupabase().schema('v2');

/** Lists display-ready hosts for an event, in their saved order. */
export async function listHosts(eventId: string): Promise<readonly HostCard[]> {
  if (!z.uuid().safeParse(eventId).success) return [];

  const { data, error } = await v2().from('event_hosts').select(HOST_COLUMNS).eq('event_id', eventId).order('sort_order');
  if (error) throw new UnavailableError('Hosts could not be loaded.', { cause: error });

  return data.flatMap(toHostCard);
}

/**
 * Saves the complete ordered host list. Removing absent people first makes a replacement safe when it would
 * otherwise temporarily violate either unique `(event_id, person_id)` constraint.
 */
export async function saveHosts(eventId: string, people: readonly HostFields[]): Promise<void> {
  if (!z.uuid().safeParse(eventId).success) throw new UnavailableError('Invalid event id.');

  const failure = "The event's hosts couldn't be saved.";
  const { data: current, error: readError } = await v2().from('event_hosts').select('team_id, guest_id').eq('event_id', eventId);
  if (readError) throw new UnavailableError(failure, { cause: readError });

  const wanted = new Set(people.map(hostKey));
  for (const row of current) {
    const currentHost = row.team_id ? { kind: 'team' as const, personId: row.team_id } : { kind: 'guest' as const, personId: row.guest_id };
    if (!currentHost.personId || wanted.has(`${currentHost.kind}:${currentHost.personId}`)) continue;

    const removal = v2().from('event_hosts').delete().eq('event_id', eventId);
    const { error } = currentHost.kind === 'team'
      ? await removal.eq('team_id', currentHost.personId)
      : await removal.eq('guest_id', currentHost.personId);
    if (error) throw new UnavailableError(failure, { cause: error });
  }

  await upsertHosts(eventId, people, 'team', failure);
  await upsertHosts(eventId, people, 'guest', failure);
}

/** Lists every guest-event speaker link for photo tagging. */
export async function listSpeakerLinks(): Promise<readonly SpeakerLink[]> {
  const { data, error } = await v2().from('event_hosts').select('event_id, guest_id').not('guest_id', 'is', null);
  if (error) throw new UnavailableError("Who speaks at which event couldn't be loaded.", { cause: error });

  return data.flatMap((row) => {
    const parsed = SpeakerLinkRowSchema.safeParse(row);
    return parsed.success ? [{ eventId: parsed.data.event_id, guestId: parsed.data.guest_id }] : [];
  });
}

/** Adds and removes a guest's event links, appending new events after their existing hosts. */
export async function setGuestEvents(guestId: string, wanted: readonly string[]): Promise<void> {
  const { data, error } = await v2().from('event_hosts').select('event_id').eq('guest_id', guestId);
  if (error) throw new UnavailableError("Their events couldn't be saved.", { cause: error });

  const current = data.map((row) => row.event_id);
  for (const eventId of wanted.filter((id) => !current.includes(id))) await addGuestHost(eventId, guestId);

  const leaving = current.filter((id) => !wanted.includes(id));
  if (leaving.length === 0) return;

  const removed = await v2().from('event_hosts').delete().eq('guest_id', guestId).in('event_id', leaving);
  if (removed.error) throw new UnavailableError("Their events couldn't all be saved.", { cause: removed.error });
}

async function upsertHosts(eventId: string, people: readonly HostFields[], kind: HostFields['kind'], failure: string): Promise<void> {
  const rows = kind === 'team' ? teamRows(eventId, people) : guestRows(eventId, people);
  if (rows.length === 0) return;

  const conflict = kind === 'team' ? 'event_id,team_id' : 'event_id,guest_id';
  const { error } = await v2().from('event_hosts').upsert(rows, { onConflict: conflict });
  if (error) throw new UnavailableError(failure, { cause: error });
}

function teamRows(eventId: string, people: readonly HostFields[]): HostInsert[] {
  return people.flatMap((person, sortOrder): HostInsert[] =>
    person.kind === 'team' ? [{ event_id: eventId, team_id: person.teamId, guest_id: null, sort_order: sortOrder }] : [],
  );
}

function guestRows(eventId: string, people: readonly HostFields[]): HostInsert[] {
  return people.flatMap((person, sortOrder): HostInsert[] =>
    person.kind === 'guest' ? [{ event_id: eventId, team_id: null, guest_id: person.guestId, sort_order: sortOrder }] : [],
  );
}

async function addGuestHost(eventId: string, guestId: string): Promise<void> {
  const { data, error } = await v2().from('event_hosts').select('sort_order').eq('event_id', eventId).order('sort_order', { ascending: false }).limit(1);
  if (error) throw new UnavailableError("The host couldn't be added.", { cause: error });

  const result = await v2().from('event_hosts').insert({ event_id: eventId, guest_id: guestId, team_id: null, sort_order: (data[0]?.sort_order ?? -1) + 1 });
  if (result.error) throw new UnavailableError("The host couldn't be added.", { cause: result.error });
}

function hostKey(person: HostFields): string {
  return person.kind === 'team' ? `team:${person.teamId}` : `guest:${person.guestId}`;
}

function toHostCard(row: unknown): HostCard[] {
  const parsed = HostRowSchema.safeParse(row);
  if (!parsed.success) {
    console.warn('event_hosts.row_skipped', { problems: parsed.error.issues.map((issue) => issue.path.join('.')) });
    return [];
  }

  const host = parsed.data;
  const base = { id: host.id, eventId: host.event_id, sortOrder: host.sort_order };
  if (host.team_id && !host.guest_id && host.team?.id === host.team_id) {
    return parseHostCard({ ...base, kind: 'team', personId: host.team.id, name: host.team.name, subtitle: host.team.role, pictureUrl: host.team.picture_path ? publicUrl(BUCKETS.team, host.team.picture_path) : null, company: null, isPublic: host.team.is_public });
  }
  if (host.guest_id && !host.team_id && host.guests?.id === host.guest_id) {
    const company = host.guests.companies;
    return parseHostCard({ ...base, kind: 'guest', personId: host.guests.id, name: host.guests.name, subtitle: host.guests.title, pictureUrl: host.guests.picture_path ? publicUrl(BUCKETS.guests, host.guests.picture_path) : null, company: company ? { name: company.name, colour: company.colour, logoUrl: company.logo_path ? publicUrl(BUCKETS.logos, company.logo_path) : null } : null, isPublic: true });
  }

  console.warn('event_hosts.row_skipped', { id: host.id, reason: 'missing joined host' });
  return [];
}

function parseHostCard(value: unknown): HostCard[] {
  const parsed = HostCardSchema.safeParse(value);
  return parsed.success ? [parsed.data] : [];
}
