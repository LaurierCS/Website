import { type Event, EventSlugSchema, HexColourSchema, isStreamed, placeLabel, withStatuses } from '../../src/types/event';
import { sampleEvent } from '../fixtures/events';

function event(title: string, date: string): Event {
  return sampleEvent({ id: crypto.randomUUID(), title, date });
}

describe('an event link name', () => {
  it.each(['spooktacular-2026', 'cp312-final-review-2026', 'mtp'])('accepts %j', (slug) => {
    expect(EventSlugSchema.safeParse(slug).success).toBe(true);
  });

  it.each(['Spooktacular', 'two--dashes', '-leading', 'trailing-', 'has space', 'émile', ''])('refuses %j', (slug) => {
    expect(EventSlugSchema.safeParse(slug).success).toBe(false);
  });
});

describe('an event colour', () => {
  it('accepts #rrggbb and stores it in lowercase', () => {
    expect(HexColourSchema.parse('#FF9770')).toBe('#ff9770');
  });

  it.each(['ff9770', '#f97', '#ff97701', 'orange'])('refuses %j', (colour) => {
    expect(HexColourSchema.safeParse(colour).success).toBe(false);
  });
});

describe('placeLabel', () => {
  const inPerson = { format: 'in_person' as const, buildingCode: null, room: null, location: null };

  it.each([
    ['a building and a room number', { ...inPerson, buildingCode: 'BA', room: '201' }, 'BA201'],
    ['a building and a room in words', { ...inPerson, buildingCode: 'LH', room: '3rd floor staircase' }, 'LH · 3rd floor staircase'],
    ['a building with no room', { ...inPerson, buildingCode: 'AC' }, 'AC'],
    ['only the old location', { ...inPerson, location: 'Arts 1E1' }, 'Arts 1E1'],
    ['an online event', { ...inPerson, format: 'online' as const, location: 'Discord' }, 'Online'],
    ['nothing yet', inPerson, null],
  ])('shows %s', (_, event, label) => {
    expect(placeLabel(event)).toBe(label);
  });
});

describe('isStreamed', () => {
  it('is true only when the event has a stream link', () => {
    expect(isStreamed({ streamUrl: 'https://youtube.com/live/abc' })).toBe(true);
    expect(isStreamed({ streamUrl: null })).toBe(false);
  });
});

/** Titles with their statuses, for readable expectations. */
function statuses(events: readonly Event[], today: string) {
  return withStatuses(events, today).map(({ event: { title }, status }) => [title, status]);
}

describe('withStatuses', () => {
  it('marks the soonest event still to come as next up, later ones as upcoming and earlier ones as past', () => {
    const events = [event('Final review', '2026-12-03'), event('Hack Night', '2026-11-26'), event('Midterm review', '2026-11-18')];

    expect(statuses(events, '2026-11-20')).toEqual([
      ['Final review', 'upcoming'],
      ['Hack Night', 'next-up'],
      ['Midterm review', 'past'],
    ]);
  });

  it('counts an event today as next up, not past', () => {
    expect(statuses([event('Hack Night', '2026-11-20')], '2026-11-20')).toEqual([['Hack Night', 'next-up']]);
  });

  it('gives next up to the first of two events on the same day', () => {
    const events = [event('Workshop', '2026-11-26'), event('Social', '2026-11-26')];

    expect(statuses(events, '2026-11-20')).toEqual([
      ['Workshop', 'next-up'],
      ['Social', 'upcoming'],
    ]);
  });

  it('has no next up when every event has happened', () => {
    expect(statuses([event('Club Fair', '2026-09-16')], '2026-11-20')).toEqual([['Club Fair', 'past']]);
  });
});