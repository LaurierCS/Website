import {
  focusAt,
  groupByEvent,
  guestIdsOf,
  inOrder,
  moveFocus,
  photoName,
  placeIn,
  type Photo,
} from '../../src/types/photo';

const MTP = '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b';
const HACK_NIGHT = '7e8f9a0b-1c2d-4e3f-9a4b-5c6d7e8f9a0b';

function photo(id: string, eventId: string | null, overrides: Partial<Photo> = {}): Photo {
  return {
    id,
    path: `${id}.jpg`,
    url: `https://lcs.supabase.co/storage/v1/object/public/event-photos/${id}.jpg`,
    description: null,
    eventId,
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

const IDS = {
  a: '11111111-1111-4111-8111-111111111111',
  b: '22222222-2222-4222-8222-222222222222',
  c: '33333333-3333-4333-8333-333333333333',
  d: '44444444-4444-4444-8444-444444444444',
};

describe('groupByEvent', () => {
  it('groups photos in the order of the events list, with no-event photos last', () => {
    const photos = [photo(IDS.a, null), photo(IDS.b, HACK_NIGHT), photo(IDS.c, MTP), photo(IDS.d, HACK_NIGHT)];

    const groups = groupByEvent(photos, [MTP, HACK_NIGHT]);

    expect(groups.map((group) => group.eventId)).toEqual([MTP, HACK_NIGHT, null]);
    expect(groups[1]?.photos.map((one) => one.id)).toEqual([IDS.b, IDS.d]);
  });

  it('leaves out events that have no photos', () => {
    expect(groupByEvent([photo(IDS.a, MTP)], [HACK_NIGHT, MTP]).map((group) => group.eventId)).toEqual([MTP]);
  });

  it("still shows photos whose event isn't in the list, after the listed ones", () => {
    const unknown = '9f9f9f9f-9f9f-4f9f-8f9f-9f9f9f9f9f9f';
    const groups = groupByEvent([photo(IDS.a, unknown), photo(IDS.b, null), photo(IDS.c, MTP)], [MTP]);

    expect(groups.map((group) => group.eventId)).toEqual([MTP, unknown, null]);
  });

  it('is empty when there are no photos', () => {
    expect(groupByEvent([], [MTP])).toEqual([]);
  });
});

describe('focusAt', () => {
  it('turns a click on the shown photo into a share of its width and height', () => {
    expect(focusAt(200, 75, 800, 300)).toEqual({ x: 0.25, y: 0.25 });
  });

  it('keeps a click just outside the edge on the photo', () => {
    expect(focusAt(-3, 310, 800, 300)).toEqual({ x: 0, y: 1 });
  });
});

describe('moveFocus', () => {
  it('moves the focus point by a share of the photo', () => {
    const moved = moveFocus({ x: 0.5, y: 0.5 }, 0.05, -0.05);
    expect(moved.x).toBeCloseTo(0.55);
    expect(moved.y).toBeCloseTo(0.45);
  });

  it('stops at the edges', () => {
    expect(moveFocus({ x: 0.98, y: 0.02 }, 0.05, -0.05)).toEqual({ x: 1, y: 0 });
  });
});

describe('photoName', () => {
  it('names a photo by its description, or says it has none', () => {
    expect(photoName({ description: 'The panel' })).toBe('The panel');
    expect(photoName({ description: null })).toBe('a photo with no description');
  });
});

const GUEST = '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a';

describe('placeIn', () => {
  it("reads a photo's place in an event's gallery, the team credits or a guest's photos", () => {
    const tagged = photo(IDS.a, MTP, { galleryOrder: 2, teamOrder: 7, guestOrder: { [GUEST]: 3 } });
    expect(placeIn({ kind: 'event', eventId: MTP }, tagged)).toBe(2);
    expect(placeIn({ kind: 'team' }, tagged)).toBe(7);
    expect(placeIn({ kind: 'guest', guestId: GUEST }, tagged)).toBe(3);
  });
});

describe('inOrder', () => {
  it('puts ordered photos first, then the ones not ordered yet, oldest first', () => {
    const photos = [
      photo(IDS.a, null, { teamOrder: 0, createdAt: '2026-11-20T10:00:00+00:00' }),
      photo(IDS.b, null, { teamOrder: 2 }),
      photo(IDS.c, null, { teamOrder: 0, createdAt: '2026-11-18T10:00:00+00:00' }),
      photo(IDS.d, null, { teamOrder: 1 }),
    ];

    expect(inOrder(photos, { kind: 'team' }).map((one) => one.id)).toEqual([IDS.d, IDS.b, IDS.c, IDS.a]);
  });
});

describe('groupByEvent ordering', () => {
  it("puts each event's photos in its gallery order", () => {
    const photos = [photo(IDS.a, MTP, { galleryOrder: 2 }), photo(IDS.b, MTP, { galleryOrder: 1 })];

    expect(groupByEvent(photos, [MTP])[0]?.photos.map((one) => one.id)).toEqual([IDS.b, IDS.a]);
  });
});

describe('guestIdsOf', () => {
  it('lists the guests tagged in a photo', () => {
    expect(guestIdsOf(photo(IDS.a, null, { guestOrder: { [GUEST]: 1 } }))).toEqual([GUEST]);
  });
});
