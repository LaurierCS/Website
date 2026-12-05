/**
 * The photo library in Supabase v2: every photo in one place, whatever it's used for. Rows are checked and turned
 * into `Photo`s here, once, so pages get typed data. Files live in the `event-photos` bucket.
 */
import { z } from 'zod';
import type { Database } from '../../types/database.types';
import {
  type BatchDefaults,
  guestIdsOf,
  type Photo,
  type PhotoChanges,
  type PhotoEdits,
  type PhotoGuestTag,
  type PhotoOrder,
  PhotoSchema,
} from '../../types/photo';
import { IMPORT_FAILED } from '../csv/csv-import';
import { UnavailableError } from '../server/errors';
import { BUCKETS, publicUrl, removeImage, uploadImage } from '../server/storage';
import { getSupabase } from '../server/supabase';
import type { PreparedPhoto } from '../ui/prepare-photo';

// One template string, not pieces joined with +, so supabase-js can read the columns and type the rows from it.
const COLUMNS = `id, path, alt, event_id, is_team_photo, on_event_page, width, height, focus_x, focus_y, sort_order, team_sort_order,
  created_at, photo_guests(guest_id, sort_order)`;

type PhotoRow = Pick<
  Database['v2']['Tables']['photos']['Row'],
  | 'id'
  | 'path'
  | 'alt'
  | 'event_id'
  | 'is_team_photo'
  | 'on_event_page'
  | 'width'
  | 'height'
  | 'focus_x'
  | 'focus_y'
  | 'sort_order'
  | 'team_sort_order'
  | 'created_at'
> & { photo_guests: ReadonlyArray<{ guest_id: string; sort_order: number }> };

const v2 = () => getSupabase().schema('v2');

/**
 * Replaces the guests tagged in every photo in `tags` with the ones given, all or nothing. Photos not in `tags`
 * keep theirs.
 * @throws UnavailableError when the import is refused or Supabase can't be reached; nothing is saved then.
 */
export async function importPhotoGuests(tags: readonly PhotoGuestTag[]): Promise<void> {
  const rows = tags.map(({ photoId, guestId, sortOrder }) => ({
    photo_id: photoId,
    guest_id: guestId,
    sort_order: sortOrder,
  }));
  const { error } = await v2().rpc('import_photo_guests', { rows });
  if (error) throw new UnavailableError(IMPORT_FAILED, { cause: error });
}

/**
 * Every photo, newest first. Empty when there are none. A row that doesn't fit `Photo` is left out and logged, so
 * one bad row can't hide every other photo.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listPhotos(): Promise<readonly Photo[]> {
  const { data, error } = await v2().from('photos').select(COLUMNS).order('created_at', { ascending: false });
  if (error) throw new UnavailableError('Photos could not be loaded.', { cause: error });
  return data.flatMap((row) => toPhoto(row) ?? []);
}

/**
 * Uploads one photo and saves it with the batch's event, team and event-page settings and guest. If the row or the
 * guest tag can't be saved, everything for this photo is undone, so a failed photo leaves nothing behind and can be
 * tried again.
 * @throws UnavailableError when the file or the row could not be saved.
 */
export async function uploadPhoto(photo: PreparedPhoto, defaults: BatchDefaults): Promise<void> {
  const path = await uploadImage(BUCKETS.photos, photo.image);
  const { data, error } = await v2()
    .from('photos')
    .insert({
      path,
      width: photo.width,
      height: photo.height,
      event_id: defaults.eventId,
      is_team_photo: defaults.isTeamPhoto,
      on_event_page: defaults.onEventPage,
    })
    .select('id')
    .single();
  if (error) {
    await removeImage(BUCKETS.photos, path);
    throw new UnavailableError("The photo couldn't be saved.", { cause: error });
  }
  if (defaults.guestId === null) return;

  const tagged = await v2().from('photo_guests').insert({ photo_id: data.id, guest_id: defaults.guestId });
  if (tagged.error) {
    // The file goes only once its row has, so a row is never left pointing at a missing file.
    const undone = await v2().from('photos').delete().eq('id', data.id);
    if (!undone.error) await removeImage(BUCKETS.photos, path);
    throw new UnavailableError("The photo couldn't be tagged with the guest, so it wasn't saved.", {
      cause: tagged.error,
    });
  }
}

/**
 * One photo by id, or null when there is no such photo (including an id that isn't a valid id at all).
 * @throws UnavailableError when Supabase cannot be reached, or the saved photo has data the admin can't read.
 */
export async function getPhoto(id: string): Promise<Photo | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await v2().from('photos').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw new UnavailableError('This photo could not be loaded.', { cause: error });
  if (!data) return null;
  const photo = toPhoto(data);
  if (!photo) throw new UnavailableError("This photo has saved data the admin can't read. It needs fixing in Supabase.");
  return photo;
}

/**
 * Sets the same changes on every photo in `ids`, in one statement, so either all of them change or none do.
 * @throws UnavailableError when it was refused, or some of the photos are gone.
 */
export async function updatePhotos(ids: readonly string[], changes: PhotoChanges): Promise<void> {
  const { data, error } = await v2()
    .from('photos')
    .update({
      alt: changes.description,
      event_id: changes.eventId,
      is_team_photo: changes.isTeamPhoto,
      on_event_page: changes.onEventPage,
    })
    .in('id', ids)
    .select('id');
  if (error || data.length !== ids.length) throw new UnavailableError("The photos couldn't be changed.", { cause: error });
}

/**
 * Tags a guest in every photo in `ids`. Photos they're already tagged in stay as they are.
 * @throws UnavailableError when the tags were refused.
 */
export async function tagGuest(ids: readonly string[], guestId: string): Promise<void> {
  const { error } = await v2()
    .from('photo_guests')
    .upsert(
      ids.map((photoId) => ({ photo_id: photoId, guest_id: guestId })),
      { onConflict: 'photo_id,guest_id', ignoreDuplicates: true },
    );
  if (error) throw new UnavailableError("The guest couldn't be tagged.", { cause: error });
}

/**
 * Saves everything changed on one photo: its description, event, team and event-page settings and focus point,
 * then the guests added and taken off.
 * @throws UnavailableError when any part couldn't be saved. What saved before the failure stays saved.
 */
export async function savePhoto(photo: Photo, edits: PhotoEdits): Promise<void> {
  const { data, error } = await v2()
    .from('photos')
    .update({
      alt: edits.description,
      event_id: edits.eventId,
      is_team_photo: edits.isTeamPhoto,
      on_event_page: edits.onEventPage,
      focus_x: edits.focus.x,
      focus_y: edits.focus.y,
    })
    .eq('id', photo.id)
    .select('id');
  if (error || data.length === 0) throw new UnavailableError("The photo couldn't be saved.", { cause: error });

  const tagged = guestIdsOf(photo);
  const added = edits.guestIds.filter((id) => !tagged.includes(id));
  const removed = tagged.filter((id) => !edits.guestIds.includes(id));
  for (const guestId of added) await tagGuest([photo.id], guestId);
  if (removed.length > 0) {
    const untagged = await v2().from('photo_guests').delete().eq('photo_id', photo.id).in('guest_id', removed);
    if (untagged.error) {
      throw new UnavailableError("The photo was saved, but the guests taken off it weren't.", { cause: untagged.error });
    }
  }
}

/**
 * Deletes the photos, then their files. Their guest tags go with them.
 * @throws UnavailableError when the delete was refused, or some of the photos were already gone.
 */
export async function deletePhotos(photos: readonly Photo[]): Promise<void> {
  const ids = photos.map((photo) => photo.id);
  const { data, error } = await v2().from('photos').delete().in('id', ids).select('id');
  if (error || data.length !== ids.length) throw new UnavailableError("The photos couldn't be deleted.", { cause: error });
  for (const photo of photos) await removeImage(BUCKETS.photos, photo.path);
}

/**
 * Saves `ids` as the new `order`: an event's gallery, the team credits or a guest's photos, first to last. It's one
 * statement, so either the whole order saves or none of it does.
 * @throws UnavailableError when it was refused, or a photo isn't in that order any more.
 */
export async function reorderPhotos(order: PhotoOrder, ids: readonly string[]): Promise<void> {
  const { error } = await saveOrder(order, [...ids]);
  if (error) throw new UnavailableError("The new order couldn't be saved.", { cause: error });
}

// Each order has its own database function, which checks every photo belongs to it.
function saveOrder(order: PhotoOrder, photoIds: string[]) {
  switch (order.kind) {
    case 'event':
      return v2().rpc('reorder_event_photos', { for_event: order.eventId, photo_ids: photoIds });
    case 'team':
      return v2().rpc('reorder_team_photos', { photo_ids: photoIds });
    case 'guest':
      return v2().rpc('reorder_guest_photos', { for_guest: order.guestId, photo_ids: photoIds });
  }
}

function toPhoto(row: PhotoRow): Photo | null {
  const parsed = PhotoSchema.safeParse({
    id: row.id,
    path: row.path,
    url: publicUrl(BUCKETS.photos, row.path),
    description: row.alt,
    eventId: row.event_id,
    isTeamPhoto: row.is_team_photo,
    onEventPage: row.on_event_page,
    width: row.width,
    height: row.height,
    focus: { x: row.focus_x, y: row.focus_y },
    guestOrder: Object.fromEntries(row.photo_guests.map((tag) => [tag.guest_id, tag.sort_order])),
    galleryOrder: row.sort_order,
    teamOrder: row.team_sort_order,
    createdAt: row.created_at,
  });
  if (parsed.success) return parsed.data;
  const problems = parsed.error.issues.map((issue) => issue.path.join('.'));
  console.warn('photos.row_skipped', { id: row.id, problems });
  return null;
}
