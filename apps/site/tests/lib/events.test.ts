import { describe, expect, it } from 'vitest';
import type { ClubEvent } from '../../src/lib/club-events';
import { calendarMonths, eventArchive, upcomingEvents } from '../../src/lib/events';

const event = (id: string, date: string, time: string | null = '18:00'): ClubEvent => ({
  id,
  slug: id,
  title: id,
  date,
  time,
  location: null,
  photoUrl: null,
});

describe('upcomingEvents', () => {
  it('keeps today and later, soonest first, earlier times first and unknown times last on a shared day', () => {
    const events = [
      event('later', '2026-12-03'),
      event('past', '2026-11-12'),
      event('today-tba', '2026-11-23', null),
      event('today-evening', '2026-11-23', '19:00'),
      event('today-noon', '2026-11-23', '12:00'),
    ];
    expect(upcomingEvents(events, '2026-11-23').map((e) => e.id)).toEqual([
      'today-noon',
      'today-evening',
      'today-tba',
      'later',
    ]);
  });

  it('is empty when nothing is coming up', () => {
    expect(upcomingEvents([event('past', '2026-11-12')], '2026-11-23')).toEqual([]);
  });
});

describe('calendarMonths', () => {
  it('runs from this month to the month of the last upcoming event, and opens on this month', () => {
    const events = [event('a', '2026-11-26'), event('b', '2027-01-08')];
    expect(calendarMonths('2026-11-23', events)).toEqual({
      months: [
        { year: 2026, month: 11 },
        { year: 2026, month: 12 },
        { year: 2027, month: 1 },
      ],
      start: 0,
    });
  });

  it('goes back only to earlier months that had events, skipping the empty ones', () => {
    const events = [event('june', '2026-06-10'), event('march', '2026-03-05'), event('also-june', '2026-06-20'), event('now', '2026-11-26')];
    expect(calendarMonths('2026-11-23', events)).toEqual({
      months: [
        { year: 2026, month: 3 },
        { year: 2026, month: 6 },
        { year: 2026, month: 11 },
      ],
      start: 2,
    });
  });

  it('is just this month when there are no events', () => {
    expect(calendarMonths('2026-11-23', [])).toEqual({ months: [{ year: 2026, month: 11 }], start: 0 });
  });
});

describe('eventArchive', () => {
  it('puts the events to come first, soonest first, then the past ones, newest first', () => {
    const events = [event('a', '2026-10-01'), event('b', '2026-12-01'), event('c', '2026-11-01'), event('d', '2026-11-23')];
    const archive = eventArchive(events, '2026-11-23');

    expect(archive.upcoming.map(({ id }) => id)).toEqual(['d', 'b']);
    expect(archive.past.map(({ id }) => id)).toEqual(['c', 'a']);
  });
});
