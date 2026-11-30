import { describe, expect, it } from 'vitest';
import { toClubEvent } from '../../src/lib/club-events';

const pictureUrl = (path: string) => `https://lcs.supabase.co/storage/v1/object/public/event-media/${path}`;

const ROW = {
  id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e',
  slug: 'cp312-final-review-2026',
  title: 'CP312 Final Review',
  date: '2026-12-03',
  start_time: '18:30:00',
  poster_path: 'cp312/poster.png',
  format: 'in_person',
  building_code: 'N',
  room: '2085',
  location: null,
};

describe('toClubEvent', () => {
  it('reads an events row into what the tickets show', () => {
    expect(toClubEvent(ROW, pictureUrl)).toEqual({
      id: ROW.id,
      slug: 'cp312-final-review-2026',
      title: 'CP312 Final Review',
      date: '2026-12-03',
      time: '18:30',
      location: 'N2085',
      photoUrl: pictureUrl('cp312/poster.png'),
    });
  });

  it('leaves the time, place and photo unknown when the event has none yet', () => {
    const bare = { ...ROW, start_time: null, poster_path: null, building_code: null, room: null };
    expect(toClubEvent(bare, pictureUrl)).toMatchObject({ time: null, location: null, photoUrl: null });
  });

  it.each([
    ['no link name', { slug: null }],
    ['a link name with capitals', { slug: 'CP312' }],
    ['no title', { title: '  ' }],
    ['no date', { date: 'soon' }],
  ])('is null with %s', (_, broken) => {
    expect(toClubEvent({ ...ROW, ...broken }, pictureUrl)).toBeNull();
  });
});
