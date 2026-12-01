/**
 * Reading and saving an event's "What's in store" points (its topics) in Supabase v2. Rows are checked and turned
 * into `EventTopic`s here, once.
 */
import { z } from 'zod';
import type { Database } from '../../types/database.types';
import { type EventTopic, EventTopicSchema, type TopicFields } from '../../types/event-topic';
import { UnavailableError } from '../server/errors';
import { getSupabase } from '../server/supabase';

type TopicRow = Database['v2']['Tables']['event_topics']['Row'];
type TopicInsert = Database['v2']['Tables']['event_topics']['Insert'];

const COLUMNS = 'id, event_id, text, icon, sort_order';

const v2 = () => getSupabase().schema('v2');

/**
 * An event's topics, in order. Empty when it has none. A row that doesn't fit `EventTopic` is left out and logged.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listTopics(eventId: string): Promise<readonly EventTopic[]> {
  if (!z.uuid().safeParse(eventId).success) return [];
  const { data, error } = await v2().from('event_topics').select(COLUMNS).eq('event_id', eventId).order('sort_order');
  if (error) throw new UnavailableError("The event's topics could not be loaded.", { cause: error });
  return data.flatMap((row) => toTopic(row) ?? []);
}

/**
 * Saves the event's topics as the list given, in that order: changed and new topics are written first, then the
 * ones taken out are deleted, so a failure part way never loses a topic.
 * @throws UnavailableError when the topics could not be saved.
 */
export async function saveTopics(eventId: string, topics: readonly TopicFields[]): Promise<void> {
  // A new topic gets its id here, so the same list says which rows to keep.
  const kept = topics.map((topic) => topic.id ?? crypto.randomUUID());
  const rows: TopicInsert[] = topics.map((topic, index) => ({
    id: kept[index],
    event_id: eventId,
    text: topic.text.trim(),
    icon: topic.icon,
    sort_order: index,
  }));
  const failure = "The event's topics couldn't be saved.";
  if (rows.length > 0) {
    const { error } = await v2().from('event_topics').upsert(rows, { onConflict: 'id' });
    if (error) throw new UnavailableError(failure, { cause: error });
  }
  const removal = v2().from('event_topics').delete().eq('event_id', eventId);
  const { error } = kept.length > 0 ? await removal.not('id', 'in', `(${kept.join(',')})`) : await removal;
  if (error) throw new UnavailableError(failure, { cause: error });
}

function toTopic(row: TopicRow): EventTopic | null {
  const parsed = EventTopicSchema.safeParse({
    id: row.id,
    eventId: row.event_id,
    text: row.text,
    icon: row.icon,
    sortOrder: row.sort_order,
  });
  if (parsed.success) return parsed.data;
  console.warn('event_topics.row_skipped', { id: row.id, problems: parsed.error.issues.map((issue) => issue.path.join('.')) });
  return null;
}
