/**
 * The week strip on next-up.ics: the seven days of the event's week, Sunday first, with the event's day and today
 * marked. Pure date maths in UTC, like the rest of the site's dates, so no time zone moves a day.
 */
import { type IsoDate, isoDate } from './dates';

export type StripDay = Readonly<{
  date: IsoDate;
  /** The weekday's first letter, like "W". */
  letter: string;
  day: number;
  isEvent: boolean;
  isToday: boolean;
}>;

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

/** The week from the Sunday on or before `event` to the Saturday after, marking `event` and `today`. */
export function weekStrip(event: IsoDate, today: IsoDate): readonly StripDay[] {
  const start = new Date(`${event}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());
  return LETTERS.map((letter, index) => {
    const day = new Date(start);
    day.setUTCDate(start.getUTCDate() + index);
    const date = isoDate(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate());
    return { date, letter, day: day.getUTCDate(), isEvent: date === event, isToday: date === today };
  });
}
