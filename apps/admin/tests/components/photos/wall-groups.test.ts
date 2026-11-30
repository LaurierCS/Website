import { viewFrom } from '../../../src/components/photos/photo-views';
import { wallGroups } from '../../../src/components/photos/wall-groups';
import type { Guest } from '../../../src/types/guest';
import type { Photo } from '../../../src/types/photo';
import { sampleEvent } from '../../fixtures/events';

const MTP = sampleEvent({ id: '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b', title: 'Meet the Professionals', date: '2026-11-19' });
const STEPHANIE: Guest = {
  id: '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a',
  name: 'Stephanie Yee',
  title: null,
  companyId: null,
  picturePath: null,
  pictureUrl: null,
  linkUrl: null,
};
const KANWAR: Guest = { ...STEPHANIE, id: '6e5d4c3b-2a1f-4e0d-9c8b-7a6f5e4d3c2b', name: 'Kanwar Anand' };

function photo(id: string, overrides: Partial<Photo> = {}): Photo {
  return {
    id,
    path: `${id}.jpg`,
    url: `https://lcs.supabase.co/storage/v1/object/public/event-photos/${id}.jpg`,
    description: null,
    eventId: null,
    isTeamPhoto: false,
    onEventPage: false,
    width: 1600,
    height: 1200,
    focus: { x: 0.5, y: 0.5 },
    guestOrder: {},
    galleryOrder: 0,
    teamOrder: 0,
    createdAt: '2026-11-19T23:10:00+00:00',
    ...overrides,
  };
}

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

describe('wallGroups', () => {
  it('by event: each event can be put in order, the photos with no event yet cannot', () => {
    const groups = wallGroups('events', [photo(A, { eventId: MTP.id }), photo(B)], [MTP], []);

    expect(groups.map((group) => [group.title, group.order])).toEqual([
      ['Meet the Professionals', { kind: 'event', eventId: MTP.id }],
      ['No event yet', null],
    ]);
  });

  it('team credits: only the team photos, in the order the credits show them', () => {
    const photos = [
      photo(A, { isTeamPhoto: true, teamOrder: 2 }),
      photo(B),
      photo(C, { isTeamPhoto: true, teamOrder: 1 }),
    ];

    const [credits] = wallGroups('team', photos, [], []);

    expect(credits?.photos.map((one) => one.id)).toEqual([C, A]);
    expect(credits?.order).toEqual({ kind: 'team' });
  });

  it('team credits: no group at all when no photo is in the credits', () => {
    expect(wallGroups('team', [photo(A)], [], [])).toEqual([]);
  });

  it("speakers: one group per tagged speaker, with their photos in that speaker's order", () => {
    const photos = [
      photo(A, { guestOrder: { [STEPHANIE.id]: 2, [KANWAR.id]: 1 } }),
      photo(B, { guestOrder: { [STEPHANIE.id]: 1 } }),
      photo(C),
    ];

    const groups = wallGroups('speakers', photos, [], [KANWAR, STEPHANIE]);

    expect(groups.map((group) => [group.title, group.photos.map((one) => one.id)])).toEqual([
      ['Kanwar Anand', [A]],
      ['Stephanie Yee', [B, A]],
    ]);
  });
});

describe('viewFrom', () => {
  it('reads the view from the URL, falling back to by event', () => {
    expect(viewFrom('team')).toBe('team');
    expect(viewFrom('speakers')).toBe('speakers');
    expect(viewFrom(null)).toBe('events');
    expect(viewFrom('nonsense')).toBe('events');
  });
});
