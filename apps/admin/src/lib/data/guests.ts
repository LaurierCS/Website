/**
 * Reading, adding, changing, importing and deleting guests in Supabase v2, with their headshots. Rows are checked
 * and turned into `Guest`s here, once, so pages get typed data.
 */
import { z } from 'zod';
import { CompanyBadgeSchema } from '../../types/company';
import { type Guest, type GuestBookLine, type GuestFields, GuestSchema, type GuestUses } from '../../types/guest';
import { IMPORT_FAILED, type ImportRows } from '../csv/csv-import';
import { UnavailableError } from '../server/errors';
import { setGuestEvents } from './event-hosts';
import { BUCKETS, publicUrl, removeImage, uploadImage } from '../server/storage';
import { getSupabase } from '../server/supabase';
import type { PictureChange } from '../ui/images';

const COLUMNS = 'id, name, title, company_id, picture_path, link_url';
// The guest book also needs each guest's company and how many events and photos they're in.
const BOOK_COLUMNS = `${COLUMNS}, companies(id, name, colour), event_hosts(events(date)), photo_guests(count)`;
const USES_COLUMNS = 'event_hosts(events(id, title, date)), photo_guests(count)';

const v2 = () => getSupabase().schema('v2');

const GuestRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string().nullable(),
  company_id: z.string().nullable(),
  picture_path: z.string().nullable(),
  link_url: z.string().nullable(),
});

// PostgREST returns an embedded count as a one-item list, like [{ count: 3 }].
const COUNT = z.array(z.object({ count: z.number().int().nonnegative() })).transform((rows) => rows[0]?.count ?? 0);

const BookRowSchema = GuestRowSchema.extend({
  companies: CompanyBadgeSchema.nullable(),
  event_hosts: z.array(z.object({ events: z.object({ date: z.iso.date() }) })),
  photo_guests: COUNT,
});

const UsesRowSchema = z.object({
  event_hosts: z.array(z.object({ events: z.object({ id: z.uuid(), title: z.string(), date: z.string() }) })),
  photo_guests: COUNT,
});

/**
 * Every guest, sorted by name. Empty when there are none. A row that doesn't fit `Guest` is left out and logged,
 * so one bad row can't hide every other guest.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listGuests(): Promise<readonly Guest[]> {
  const { data, error } = await v2().from('guests').select(COLUMNS).order('name');
  if (error) throw new UnavailableError('Guests could not be loaded.', { cause: error });
  return data.flatMap((row) => toGuest(row) ?? []);
}

/**
 * The guest book: every guest, by name, with their company, how many events and photos they're in, and the day
 * they last spoke. Empty when there are none. A row that doesn't fit is left out and logged.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listGuestBook(): Promise<readonly GuestBookLine[]> {
  const { data, error } = await v2().from('guests').select(BOOK_COLUMNS).order('name');
  if (error) throw new UnavailableError('The guest book could not be loaded.', { cause: error });
  return data.flatMap((row: unknown) => {
    const parsed = BookRowSchema.safeParse(row);
    if (!parsed.success) {
      skipped(row, parsed.error);
      return [];
    }
    const guest = toGuest(parsed.data);
    if (!guest) return [];
    const { companies, event_hosts, photo_guests } = parsed.data;
    // `YYYY-MM-DD` days sort as text, so the greatest is the latest.
    const days = event_hosts.map((host) => host.events.date).sort();
    return [
      { guest, company: companies, events: days.length, photos: photo_guests, lastSpoke: days.at(-1) ?? null },
    ];
  });
}

/**
 * One guest by id, or null when there is no such guest (including an id that isn't a valid id at all).
 * @throws UnavailableError when Supabase cannot be reached, or the saved guest has data the admin can't read.
 */
export async function getGuest(id: string): Promise<Guest | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await v2().from('guests').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw new UnavailableError('This guest could not be loaded.', { cause: error });
  if (!data) return null;
  const guest = toGuest(data);
  if (!guest) {
    throw new UnavailableError("This guest has saved data the admin can't read. It needs fixing in Supabase.");
  }
  return guest;
}

/**
 * The events a guest hosts and how many photos they're tagged in, so deleting them can say what they come off.
 * @throws UnavailableError when Supabase cannot be reached or the guest is gone.
 */
export async function getGuestUses(id: string): Promise<GuestUses> {
  const { data, error } = await v2().from('guests').select(USES_COLUMNS).eq('id', id).maybeSingle();
  const parsed = UsesRowSchema.safeParse(data);
  if (error || !parsed.success) {
    throw new UnavailableError("Where this guest shows up couldn't be loaded.", { cause: error ?? parsed.error });
  }
  return { events: parsed.data.event_hosts.map((host) => host.events), photos: parsed.data.photo_guests };
}

/**
 * Adds a guest and puts them on the events they speak at, uploading their headshot first when one was chosen.
 * All or nothing: if any of it can't be saved, the guest and the uploaded headshot are taken away again, so trying
 * again never makes a second copy.
 * @returns The new guest's id.
 * @throws UnavailableError when the headshot, the guest or their events could not be saved.
 */
export async function createGuest(
  fields: GuestFields,
  picture: PictureChange,
  eventIds: readonly string[],
): Promise<string> {
  const newPhotoPath = picture.kind === 'replace' ? await uploadImage(BUCKETS.guests, picture.image) : null;
  const undoPhoto = async () => {
    if (newPhotoPath) await removeImage(BUCKETS.guests, newPhotoPath);
  };
  const { data, error } = await v2()
    .from('guests')
    .insert({
      name: fields.name,
      title: fields.title,
      company_id: fields.companyId,
      link_url: fields.linkUrl,
      picture_path: newPhotoPath,
    })
    .select('id');
  const id = data?.[0]?.id;
  if (error || !id) {
    await undoPhoto();
    throw new UnavailableError(`${fields.name} couldn't be saved.`, { cause: error });
  }
  try {
    await setGuestEvents(id, eventIds);
  } catch (cause) {
    // Deleting the guest also takes them off any event already added.
    await v2().from('guests').delete().eq('id', id);
    await undoPhoto();
    throw new UnavailableError(`${fields.name} couldn't be saved.`, { cause });
  }
  return id;
}

/**
 * Saves the fields an exec changed on a guest, and their headshot change; every other field stays as it was. With
 * neither (only their events changed) there is nothing to save here.
 * @throws UnavailableError when it could not be saved (Supabase down, the guest is gone, or the update was refused).
 */
export async function updateGuest(guest: Guest, changes: Partial<GuestFields>, picture: PictureChange): Promise<void> {
  const newPhotoPath = picture.kind === 'replace' ? await uploadImage(BUCKETS.guests, picture.image) : null;
  const row = {
    ...toRow(changes),
    ...(picture.kind === 'keep' ? {} : { picture_path: newPhotoPath }),
  };
  if (Object.keys(row).length === 0) return;
  const { data, error } = await v2().from('guests').update(row).eq('id', guest.id).select('id');
  if (error || data.length === 0) {
    if (newPhotoPath) await removeImage(BUCKETS.guests, newPhotoPath);
    throw new UnavailableError("Your changes couldn't be saved.", { cause: error });
  }
  if (picture.kind !== 'keep' && guest.picturePath) await removeImage(BUCKETS.guests, guest.picturePath);
}

/**
 * Deletes a guest, then their headshot. They come off the events they hosted and the photos they were tagged in.
 * @throws UnavailableError when the guest could not be deleted (Supabase down, or the delete was refused).
 */
export async function deleteGuest(guest: Guest): Promise<void> {
  const { data, error } = await v2().from('guests').delete().eq('id', guest.id).select('id');
  if (error || data.length === 0) {
    throw new UnavailableError(`${guest.name} couldn't be deleted.`, { cause: error });
  }
  if (guest.picturePath) await removeImage(BUCKETS.guests, guest.picturePath);
}

/**
 * Saves a checked CSV import in one go, all or nothing: the new guests, then every field of the changed ones (by
 * `id`). Headshots and the events they speak at are never touched.
 * @throws UnavailableError when nothing could be saved (Supabase down, the import refused, or a changed guest gone).
 */
export async function importGuests({ added, changed }: ImportRows<GuestFields>): Promise<void> {
  const { error } = await v2().rpc('import_guests', {
    new_rows: added.map(toRow),
    changed_rows: changed.map(({ id, fields }) => ({ id, ...toRow(fields) })),
  });
  if (error) throw new UnavailableError(IMPORT_FAILED, { cause: error });
}

/** The columns for the fields given, and only those, so a save never clears a field nobody changed. */
function toRow(fields: Partial<GuestFields>) {
  return {
    ...(fields.name !== undefined && { name: fields.name }),
    ...(fields.title !== undefined && { title: fields.title }),
    ...(fields.companyId !== undefined && { company_id: fields.companyId }),
    ...(fields.linkUrl !== undefined && { link_url: fields.linkUrl }),
  };
}

function toGuest(row: unknown): Guest | null {
  const columns = GuestRowSchema.safeParse(row);
  if (!columns.success) {
    skipped(row, columns.error);
    return null;
  }
  const guest = columns.data;
  const parsed = GuestSchema.safeParse({
    id: guest.id,
    name: guest.name,
    title: guest.title,
    companyId: guest.company_id,
    picturePath: guest.picture_path,
    pictureUrl: guest.picture_path ? publicUrl(BUCKETS.guests, guest.picture_path) : null,
    linkUrl: guest.link_url === '' ? null : guest.link_url,
  });
  if (parsed.success) return parsed.data;
  skipped(row, parsed.error);
  return null;
}

function skipped(row: unknown, error: z.ZodError): void {
  const id = typeof row === 'object' && row !== null && 'id' in row ? row.id : undefined;
  console.warn('guests.row_skipped', { id, problems: error.issues.map((issue) => issue.path.join('.')) });
}
