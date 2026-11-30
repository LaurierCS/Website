/**
 * Reading events from Supabase (the `v2` schema) for the home page: every event for the calendar and tickets, and
 * the ones with a poster for "Everything else we do". Anyone may read events.
 */
import { CLUB_EVENT_COLUMNS, toClubEvent, type ClubEvent } from '../club-events';
import { UnavailableError } from '../errors';
import { toEventPoster, type EventPoster } from '../posters';
import { BUCKETS, publicUrl } from '../storage';
import { getSupabase } from '../supabase';

const COLUMNS = 'title, category, poster_path';

/**
 * Every event, oldest first. Empty when there are none yet. An event that can't be read is left out and logged,
 * so one bad row can't hide every other event.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listClubEvents(): Promise<readonly ClubEvent[]> {
  const { data, error } = await getSupabase()
    .schema('v2')
    .from('events')
    .select(CLUB_EVENT_COLUMNS)
    .order('date')
    .order('start_time', { nullsFirst: false });
  if (error) throw new UnavailableError('The events could not be loaded.', { cause: error });
  return data.flatMap((row) => {
    const event = toClubEvent(row, (path) => publicUrl(BUCKETS.events, path));
    if (!event) console.warn('Left an event out of Coming up: its link name, title or date is not usable.', row);
    return event ?? [];
  });
}

/**
 * Every event with a poster, newest first. Empty when there are none yet. A row that can't be read is left
 * out and logged, so one bad row can't hide every other poster.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listEventPosters(): Promise<readonly EventPoster[]> {
  const { data, error } = await getSupabase()
    .schema('v2')
    .from('events')
    .select(COLUMNS)
    .not('poster_path', 'is', null)
    .order('date', { ascending: false });
  if (error) throw new UnavailableError('The event posters could not be loaded.', { cause: error });
  return data.flatMap((row) => {
    const poster = toEventPoster(row, (path) => publicUrl(BUCKETS.events, path));
    if (!poster) console.warn('Left an event out of the poster rows: its title or category is not usable.', row);
    return poster ?? [];
  });
}
