/**
 * Reading the team photos from Supabase (the `v2` schema): the photos marked as team photos, shown beside the
 * rolling team credits. Anyone may read photos.
 */
import { UnavailableError } from '../errors';
import { inCreditsOrder, toTeamPhoto, type TeamPhoto } from '../photos';
import { BUCKETS, publicUrl } from '../storage';
import { getSupabase } from '../supabase';

/**
 * Every team photo, in the order an exec put them in for the credits; ones not put in order yet come after, oldest
 * first, so a new photo joins the end. Empty when none are marked yet. A row that can't be read is left out and
 * logged, so one bad row can't hide the rest.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listTeamPhotos(): Promise<readonly TeamPhoto[]> {
  const { data, error } = await getSupabase()
    .schema('v2')
    .from('photos')
    .select('path, alt, team_sort_order')
    .eq('is_team_photo', true)
    .order('team_sort_order')
    .order('created_at');
  if (error) throw new UnavailableError('The team photos could not be loaded.', { cause: error });
  return inCreditsOrder(data).flatMap((row) => {
    const photo = toTeamPhoto(row, (path) => publicUrl(BUCKETS.photos, path));
    if (!photo) console.warn('Left a team photo out: it has no path.', row);
    return photo ?? [];
  });
}
