/** Which events can be picked as an event's "last time", the earlier event its page links back to. */
import type { Event } from '../../types/event';

/** The events before this one, of the same kind first (the last review before this review), newest first in each. */
export function earlierEvents(event: Pick<Event, 'id' | 'date' | 'category'>, events: readonly Event[]): readonly Event[] {
  // Dates are YYYY-MM-DD, so comparing the text compares the days.
  const newestFirst = events.filter((other) => other.id !== event.id && other.date < event.date).toSorted((a, b) => b.date.localeCompare(a.date));
  return [...newestFirst.filter((other) => other.category === event.category), ...newestFirst.filter((other) => other.category !== event.category)];
}
