/**
 * Reading the campus buildings from Supabase v2, for the event form's building picker. Rows are checked and
 * turned into `Building`s here, once.
 */
import { type Building, BuildingSchema } from '../../types/building';
import { UnavailableError } from '../server/errors';
import { getSupabase } from '../server/supabase';

/**
 * Every building, by name. Empty when there are none. A row that doesn't fit `Building` is left out and logged.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listBuildings(): Promise<readonly Building[]> {
  const { data, error } = await getSupabase().schema('v2').from('buildings').select('code, name').order('name');
  if (error) throw new UnavailableError('Buildings could not be loaded.', { cause: error });
  return data.flatMap((row) => {
    const parsed = BuildingSchema.safeParse(row);
    if (parsed.success) return [parsed.data];
    console.warn('buildings.row_skipped', { code: row.code, problems: parsed.error.issues.map((issue) => issue.path.join('.')) });
    return [];
  });
}
