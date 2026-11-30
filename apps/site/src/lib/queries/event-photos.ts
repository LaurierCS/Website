/**
 * Reading one event's photos page from Supabase (the `v2` schema) by its link name: the event and every photo
 * chosen for its page. Anyone may read these.
 */
import { UnavailableError } from '../errors';
import { GALLERY_COLUMNS, toEventGallery, type EventGallery } from '../event-photos';
import { BUCKETS, publicUrl } from '../storage';
import { getSupabase } from '../supabase';

/**
 * The event with this link name and its chosen photos, or null when there is no such event (or its row can't be
 * read, which is logged).
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function getEventGallery(slug: string): Promise<EventGallery | null> {
  const { data, error } = await getSupabase().schema('v2').from('events').select(GALLERY_COLUMNS).eq('slug', slug).maybeSingle();
  if (error) throw new UnavailableError("This event's photos could not be loaded.", { cause: error });
  if (!data) return null;
  const gallery = toEventGallery(data, (path) => publicUrl(BUCKETS.photos, path));
  if (!gallery) console.warn("An event's photos could not be read; shown as not found.", { slug });
  return gallery;
}
