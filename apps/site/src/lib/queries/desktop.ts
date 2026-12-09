/**
 * Reading the home page's desktop from Supabase (the `v2` schema): the settings execs change in the admin, what is
 * drawn on the Paint board and the open poll. Anyone can read them; nobody writes to them from the site's server.
 * Votes and strokes go from the browser to the `hero` function, whose address is here too.
 */
import { loadConfig } from '../config';
import { STROKES_SHOWN, toStroke, type Stroke } from '../doodles';
import { UnavailableError } from '../errors';
import { type DesktopLink, heroEndpoint } from '../hero-api';
import { toHomeSettings, type HomeSettings } from '../home-settings';
import { toPoll, type Poll } from '../poll';
import { BUCKETS, publicUrl } from '../storage';
import { getSupabase } from '../supabase';

/**
 * The desktop's settings.
 * @throws UnavailableError when Supabase cannot be reached, or the row is missing or can't be read.
 */
export async function getHomeSettings(): Promise<HomeSettings> {
  const { data, error } = await getSupabase()
    .schema('v2')
    .from('home_settings')
    .select('drawing_on, sticky_lines, room_poster_path')
    .maybeSingle();
  if (error) throw new UnavailableError("The home page's settings could not be loaded.", { cause: error });
  const settings = toHomeSettings(data, (path) => publicUrl(BUCKETS.site, path));
  if (!settings) throw new UnavailableError("The home page's settings are missing or can't be read.");
  return settings;
}

/**
 * The newest strokes on the board, oldest first so later ones draw on top. A stroke that can't be drawn is left
 * out and logged, so one bad row can't blank the board.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listBoardStrokes(): Promise<readonly Stroke[]> {
  const { data, error } = await getSupabase()
    .schema('v2')
    .from('doodle_strokes')
    .select('id, tool, color, size, points')
    .order('created_at', { ascending: false })
    .limit(STROKES_SHOWN);
  if (error) throw new UnavailableError('The Paint board could not be loaded.', { cause: error });
  return data
    .flatMap((row) => {
      const stroke = toStroke(row);
      if (!stroke) console.warn('Left a stroke off the Paint board: it cannot be drawn.', row);
      return stroke ?? [];
    })
    .toReversed();
}

/**
 * The poll open now, or null when there is none. A poll that can't be shown is left out and logged, and the
 * terminal takes its place.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function getOpenPoll(now: Date = new Date()): Promise<Poll | null> {
  const { data, error } = await getSupabase()
    .schema('v2')
    .from('polls')
    .select('id, question, closes_at, poll_options(id, position, label, votes)')
    .is('closed_at', null)
    .gt('closes_at', now.toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new UnavailableError('The poll could not be loaded.', { cause: error });
  if (!data) return null;
  const poll = toPoll(data);
  if (!poll) console.warn('Left the poll off the desktop: it cannot be shown.', data);
  return poll;
}

/** What the desktop's windows need in the browser: the `hero` function, and the project to watch live. */
export function desktopLink(): DesktopLink {
  const { supabaseUrl, supabaseAnonKey } = loadConfig();
  return { endpoint: heroEndpoint(supabaseUrl), supabaseUrl, anonKey: supabaseAnonKey };
}
