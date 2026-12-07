/**
 * Reading and changing the home page's settings in Supabase v2: whether visitors can draw, the sticky note's
 * lines and the room poster. There is one settings row, so every change updates it. The row is checked here, once,
 * so pages get typed data. Anyone can read it; only admins can change it.
 */
import { z } from 'zod';
import { type HomeSettings, HomeSettingsSchema } from '../../types/home-settings';
import { UnavailableError } from '../server/errors';
import { BUCKETS, publicUrl, removeImage, uploadImage } from '../server/storage';
import { getSupabase } from '../server/supabase';
import type { CheckedImage } from '../ui/images';

const COLUMNS = 'drawing_on, sticky_lines, room_poster_path';

// The bucket's folder for the poster, which the database checks the path against.
const POSTER_FOLDER = 'room-poster';

const v2 = () => getSupabase().schema('v2');

const SettingsRowSchema = z.object({
  drawing_on: z.boolean(),
  sticky_lines: z.array(z.string()),
  room_poster_path: z.string().nullable(),
});

type SettingsUpdate = Partial<z.infer<typeof SettingsRowSchema>>;

/**
 * The home page's settings.
 * @throws UnavailableError when Supabase cannot be reached, or the row is missing or can't be read.
 */
export async function getHomeSettings(): Promise<HomeSettings> {
  const { data, error } = await v2().from('home_settings').select(COLUMNS).maybeSingle();
  if (error) throw new UnavailableError("The home page's settings couldn't be loaded.", { cause: error });
  const row = SettingsRowSchema.safeParse(data);
  const settings = row.success
    ? HomeSettingsSchema.safeParse({
        drawingOn: row.data.drawing_on,
        stickyLines: row.data.sticky_lines,
        roomPosterPath: row.data.room_poster_path,
        roomPosterUrl: row.data.room_poster_path ? publicUrl(BUCKETS.site, row.data.room_poster_path) : null,
      })
    : row;
  if (!settings.success) {
    throw new UnavailableError("The home page's settings can't be read. They need fixing in Supabase.");
  }
  return settings.data;
}

/**
 * Lets visitors draw on the board, or stops them. The board itself stays.
 * @throws UnavailableError when it could not be saved.
 */
export async function setDrawingOn(on: boolean): Promise<void> {
  await save({ drawing_on: on }, on ? "Drawing couldn't be turned on." : "Drawing couldn't be turned off.");
}

/**
 * Saves the sticky note's lines, top to bottom; empty means a blank note.
 * @throws UnavailableError when they could not be saved.
 */
export async function setStickyLines(lines: readonly string[]): Promise<void> {
  await save({ sticky_lines: [...lines] }, "The sticky note couldn't be saved.");
}

/**
 * Puts `image` on the clubhouse wall, or the site's own poster back with null, and then deletes the poster it
 * replaced. A new poster that can't be saved on the row is deleted again, so nothing is left behind.
 * @throws UnavailableError when it could not be uploaded or saved.
 */
export async function setRoomPoster(image: CheckedImage | null, currentPath: string | null): Promise<void> {
  if (image) {
    const path = await uploadImage(BUCKETS.site, image, POSTER_FOLDER);
    try {
      await save({ room_poster_path: path }, "The poster couldn't be saved.");
    } catch (cause) {
      await removeImage(BUCKETS.site, path);
      throw cause;
    }
  } else {
    await save({ room_poster_path: null }, "The default poster couldn't be put back.");
  }
  if (currentPath) await removeImage(BUCKETS.site, currentPath);
}

/**
 * Updates the settings row.
 * @throws UnavailableError with `failure` when Supabase refuses it or no row was changed.
 */
async function save(update: SettingsUpdate, failure: string): Promise<void> {
  const { data, error } = await v2().from('home_settings').update(update).eq('id', true).select('id');
  if (error || data.length === 0) throw new UnavailableError(failure, { cause: error });
}
