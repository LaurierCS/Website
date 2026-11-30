/**
 * Which events the home page shows: what is coming up, and which months the calendar can show.
 */
import type { ClubEvent } from './club-events';
import { addMonths, monthOf, type IsoDate, type YearMonth } from './dates';

/** Events on or after `today`, soonest first (same day: earliest time first, unknown times last). */
export function upcomingEvents(events: readonly ClubEvent[], today: IsoDate): readonly ClubEvent[] {
  return events
    .filter((event) => event.date >= today)
    .toSorted((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'));
}

/** Every event split for the ticket archive: the ones to come, soonest first, then the past ones, newest first. */
export function eventArchive(
  events: readonly ClubEvent[],
  today: IsoDate,
): Readonly<{ upcoming: readonly ClubEvent[]; past: readonly ClubEvent[] }> {
  return {
    upcoming: upcomingEvents(events, today),
    // Dates are YYYY-MM-DD, so comparing the text compares the days.
    past: events.filter((event) => event.date < today).toSorted((a, b) => b.date.localeCompare(a.date)),
  };
}

/**
 * The months the calendar can step through, and the one it opens on (`start`, this month). Back from this month,
 * only the months that had events, so the arrows skip the empty stretches (like the summer); forward, every month
 * up to the last upcoming event's. Just this month when there are no events either side.
 */
export function calendarMonths(
  today: IsoDate,
  events: readonly ClubEvent[],
): Readonly<{ months: readonly YearMonth[]; start: number }> {
  const first = monthOf(today);
  const key = ({ year, month }: YearMonth) => year * 12 + month;
  const earlier = new Map<number, YearMonth>();
  let last = first;
  for (const { date } of events) {
    const month = monthOf(date);
    if (key(month) < key(first)) earlier.set(key(month), month);
    if (key(month) > key(last)) last = month;
  }
  const before = [...earlier.entries()].toSorted(([a], [b]) => a - b).map(([, month]) => month);
  const ahead = Array.from({ length: key(last) - key(first) + 1 }, (_, index) => addMonths(first, index));
  return { months: [...before, ...ahead], start: before.length };
}
