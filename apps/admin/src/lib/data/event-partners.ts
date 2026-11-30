/**
 * Reading and saving the companies and groups an event is run with ("In collaboration with") in Supabase v2.
 */
import { z } from 'zod';
import type { Database } from '../../types/database.types';
import { UnavailableError } from '../server/errors';
import { getSupabase } from '../server/supabase';

type PartnerInsert = Database['v2']['Tables']['event_partners']['Insert'];

const v2 = () => getSupabase().schema('v2');

const PartnerRowSchema = z.object({ company_id: z.uuid() });

/**
 * The ids of the companies an event is run with, in order. Empty when it has none.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listPartners(eventId: string): Promise<readonly string[]> {
  if (!z.uuid().safeParse(eventId).success) return [];
  const { data, error } = await v2().from('event_partners').select('company_id').eq('event_id', eventId).order('sort_order');
  if (error) throw new UnavailableError("The event's partners could not be loaded.", { cause: error });
  return data.flatMap((row) => {
    const parsed = PartnerRowSchema.safeParse(row);
    if (parsed.success) return [parsed.data.company_id];
    console.warn('event_partners.row_skipped', { eventId, companyId: row.company_id });
    return [];
  });
}

/**
 * Saves the event's partners as the list of company ids given, in that order: the list is written first, then
 * companies taken out are removed, so a failure part way never loses a partner.
 * @throws UnavailableError when the partners could not be saved.
 */
export async function savePartners(eventId: string, companyIds: readonly string[]): Promise<void> {
  const rows: PartnerInsert[] = companyIds.map((companyId, index) => ({
    event_id: eventId,
    company_id: companyId,
    sort_order: index,
  }));
  const failure = "The event's partners couldn't be saved.";
  if (rows.length > 0) {
    const { error } = await v2().from('event_partners').upsert(rows, { onConflict: 'event_id,company_id' });
    if (error) throw new UnavailableError(failure, { cause: error });
  }
  const removal = v2().from('event_partners').delete().eq('event_id', eventId);
  const { error } =
    companyIds.length > 0 ? await removal.not('company_id', 'in', `(${companyIds.join(',')})`) : await removal;
  if (error) throw new UnavailableError(failure, { cause: error });
}
