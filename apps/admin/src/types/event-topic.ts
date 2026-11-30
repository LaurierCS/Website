/**
 * A line of "What they'll cover" on an event's page, matching the v2 `event_topics` table: its text and the name
 * of a Lucide icon.
 */
import { z } from 'zod';

/** A Lucide icon name, e.g. `chart-line`. */
export const IconNameSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const EventTopicSchema = z.object({
  id: z.uuid(),
  eventId: z.uuid(),
  text: z.string().trim().min(1, 'Write what the topic is.').max(120, 'Keep a topic under 120 characters.'),
  /** Null shows the default icon. */
  icon: IconNameSchema.nullable(),
  sortOrder: z.number().int().nonnegative(),
});
export type EventTopic = Readonly<z.infer<typeof EventTopicSchema>>;

/** One topic as the form has it, in its place in the list. A topic not saved yet has no id. */
export type TopicFields = Readonly<{ id: string | null; text: string; icon: string | null }>;
