/**
 * Reading the Meet the Professionals speakers from Supabase (the `v2` schema): the latest Meet the Professionals
 * that has guests hosting it, with each guest's company and the photos they're tagged in. Anyone may read these.
 */
import { UnavailableError } from '../errors';
import { PLACE_COLUMNS } from '../places';
import { toEditionEvent, toSpeaker, type MtpEdition, type SpeakerUrls } from '../speakers';
import { BUCKETS, publicUrl } from '../storage';
import { getSupabase } from '../supabase';

// `!inner` keeps only events with guest hosts, and only the hosts who are guests.
const COLUMNS = `date, ${PLACE_COLUMNS}, poster_path,
  event_hosts!inner(sort_order,
    guests!inner(name, title, picture_path, link_url,
      companies(name, colour, logo_path, card_logo_path),
      photo_guests(sort_order, photos(path))))`;

const URLS: SpeakerUrls = {
  headshot: (path) => publicUrl(BUCKETS.guests, path),
  logo: (path) => publicUrl(BUCKETS.logos, path),
  photo: (path) => publicUrl(BUCKETS.photos, path),
  poster: (path) => publicUrl(BUCKETS.events, path),
};

/**
 * The latest Meet the Professionals with guest speakers, the speakers in their order; null when there isn't one
 * yet. A speaker who can't be read is left out and logged, so one bad row can't hide every other speaker.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function latestMtpEdition(): Promise<MtpEdition | null> {
  const { data, error } = await getSupabase()
    .schema('v2')
    .from('events')
    .select(COLUMNS)
    .eq('category', 'meet_the_pros')
    .order('date', { ascending: false })
    .order('sort_order', { referencedTable: 'event_hosts' })
    .limit(1);
  if (error) {
    throw new UnavailableError('The Meet the Professionals speakers could not be loaded.', { cause: error });
  }
  const [row] = data;
  if (!row) return null;
  const event = toEditionEvent(row);
  if (!event) {
    console.warn('Left out the latest Meet the Professionals: its date is not usable.', row);
    return null;
  }
  const speakers = event.hosts.flatMap((host) => {
    const speaker = toSpeaker(host, event, URLS);
    if (!speaker) console.warn('Left a speaker out: a company, title, headshot or photo is missing.', host);
    return speaker ?? [];
  });
  return { edition: event.edition, room: event.room, speakers };
}
