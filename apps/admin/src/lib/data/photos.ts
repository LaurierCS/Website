/**
 * The photo library in Supabase v2: every photo in one place, whatever it's used for. Rows are checked and turned
 * into `Photo`s here, once, so pages get typed data. Files live in the `event-photos` bucket.
 */
import type { Database } from '../../types/database.types';
import { type BatchDefaults, type Photo, PhotoSchema } from '../../types/photo';
import { UnavailableError } from '../server/errors';
import { BUCKETS, publicUrl, removeImage, uploadImage } from '../server/storage';
import { getSupabase } from '../server/supabase';
import type { PreparedPhoto } from '../ui/prepare-photo';

// One template string, not pieces joined with +, so supabase-js can read the columns and type the rows from it.
const COLUMNS = `id, path, alt, event_id, is_team_photo, width, height, focus_x, focus_y, sort_order, team_sort_order,
  created_at, photo_guests(guest_id, sort_order)`;

type PhotoRow = Pick<
  Database['v2']['Tables']['photos']['Row'],
  | 'id'
  | 'path'
  | 'alt'
  | 'event_id'
  | 'is_team_photo'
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
 * Uploads one photo and saves it with the batch's event, team setting and guest. If the row or the guest tag can't
 * be saved, everything for this photo is undone, so a failed photo leaves nothing behind and can be tried again.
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

function toPhoto(row: PhotoRow): Photo | null {
  const parsed = PhotoSchema.safeParse({
    id: row.id,
    path: row.path,
    url: publicUrl(BUCKETS.photos, row.path),
    description: row.alt,
    eventId: row.event_id,
    isTeamPhoto: row.is_team_photo,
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
