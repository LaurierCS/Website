/**
 * Reading one event's page from Supabase (the `v2` schema) by its link name, with its topics, partners, speakers,
 * resources and last time in the same read. Anyone may read these.
 */
import { UnavailableError } from '../errors';
import { EVENT_PAGE_COLUMNS, toEventPage, type EventPage, type EventPageUrls } from '../event-page';
import { BUCKETS, publicUrl } from '../storage';
import { getSupabase } from '../supabase';

const URLS: EventPageUrls = {
  poster: (path) => publicUrl(BUCKETS.events, path),
  document: (path) => publicUrl(BUCKETS.events, path),
  headshot: (path) => publicUrl(BUCKETS.guests, path),
  logo: (path) => publicUrl(BUCKETS.logos, path),
  photo: (path) => publicUrl(BUCKETS.photos, path),
};

/**
 * The event with this link name, or null when there is none (or its row can't be read, which is logged).
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function getEventPage(slug: string): Promise<EventPage | null> {
  const { data, error } = await getSupabase().schema('v2').from('events').select(EVENT_PAGE_COLUMNS).eq('slug', slug).maybeSingle();
  if (error) throw new UnavailableError("This event's page could not be loaded.", { cause: error });
  if (!data) return null;
  const page = toEventPage(data, URLS);
  if (!page) console.warn('An event page could not be read; it is shown as not found.', { slug });
  return page;
}
