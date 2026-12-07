/**
 * Reading the home page's desktop from Supabase (the `v2` schema): the settings execs change in the admin, and
 * what is drawn on the Paint board. Anyone can read both; nobody writes to them from the site.
 */
import { toStroke, type Stroke } from '../doodles';
import { UnavailableError } from '../errors';
import { toHomeSettings, type HomeSettings } from '../home-settings';
import { BUCKETS, publicUrl } from '../storage';
import { getSupabase } from '../supabase';

/** How many of the newest strokes the page draws; the admin shows the same number. */
export const STROKES_SHOWN = 2000;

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
