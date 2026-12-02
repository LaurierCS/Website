import { ConflictError, UnavailableError } from '../../../src/lib/server/errors';
import { createEvent, deleteEvent, getEvent, importEvents, listEvents, updateEvent } from '../../../src/lib/data/events';
import type { PictureChange } from '../../../src/lib/ui/images';
import { BUCKETS, removeImage, uploadImage } from '../../../src/lib/server/storage';
import type { Event, EventFields } from '../../../src/types/event';
import { sampleEvent } from '../../fixtures/events';
import { installV2Rpc, installV2Supabase, STORAGE_BASE } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');
vi.mock('../../../src/lib/server/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/lib/server/storage')>()),
  uploadImage: vi.fn(),
  removeImage: vi.fn(),
}));

const GOOD_ROW = {
  id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e',
  title: 'CP312 Midterm Review',
  description: null,
  date: '2026-11-18',
  start_time: '17:30:00',
  end_time: null,
  category: 'review',
  slug: 'cp312-midterm-review-2026',
  format: 'in_person',
  building_code: 'BA',
  room: '110',
  meeting_url: null,
  stream_url: null,
  highlights: ['food'],
  dress_code: null,
  primary_colour: null,
  secondary_colour: null,
  poster_path: null,
};

const EVENT: Event = sampleEvent({
  id: GOOD_ROW.id,
  title: 'CP312 Midterm Review',
  date: '2026-11-18',
  category: 'review',
  slug: 'cp312-midterm-review-2026',
  startTime: '17:30:00',
  buildingCode: 'BA',
  room: '110',
  highlights: ['food'],
});

const OLD_PATH = `${EVENT.id}/photos/old.png`;
const NEW_PATH = `${EVENT.id}/photos/new.png`;
const OLD_PICTURE = `${STORAGE_BASE}/${BUCKETS.events}/${OLD_PATH}`;
const NEW_IMAGE = { file: new File(['x'], 'new.png', { type: 'image/png' }), extension: 'png' };
const KEEP: PictureChange = { kind: 'keep' };
const REPLACE: PictureChange = { kind: 'replace', image: NEW_IMAGE };
const REMOVE: PictureChange = { kind: 'remove' };

const FIELDS: EventFields = {
  title: 'Hack Night',
  date: '2026-12-01',
  category: 'social',
  startTime: '19:30:00',
  endTime: null,
  format: 'in_person',
  buildingCode: 'BA',
  room: '110',
  meetingUrl: null,
  description: null,
  streamUrl: null,
  highlights: ['food', 'drinks'],
  dressCode: null,
  primaryColour: '#ff9770',
  secondaryColour: '#b794ff',
};

const SAVED = { data: [{ id: EVENT.id }], error: null };
const FAILED = { data: null, error: { message: 'boom' } };
// What Postgres sends back when the slug is already taken (a broken unique rule).
const SLUG_TAKEN = { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "events_slug_key"' } };
const NOTHING_SAVED = { data: [], error: null };

function eventsTable(overrides: Record<string, unknown> = {}) {
  return {
    select: vi.fn(() => ({
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
      eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) })),
    })),
    insert: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })),
    update: vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) })),
    delete: vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) })),
    ...overrides,
  };
}

beforeEach(() => {
  vi.mocked(uploadImage).mockResolvedValue(NEW_PATH);
});

describe('listEvents', () => {
  it('turns rows into events', async () => {
    const order = vi.fn().mockResolvedValue({ data: [GOOD_ROW], error: null });
    installV2Supabase({ events: { select: vi.fn(() => ({ order })) } });

    expect(await listEvents()).toEqual([EVENT]);
  });

  it('leaves out a malformed row instead of failing every event', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const badRow = { ...GOOD_ROW, id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f', category: 'not-a-category' };
    const order = vi.fn().mockResolvedValue({ data: [GOOD_ROW, badRow], error: null });
    installV2Supabase({ events: { select: vi.fn(() => ({ order })) } });

    expect((await listEvents()).map((event) => event.id)).toEqual([GOOD_ROW.id]);
    expect(warn).toHaveBeenCalledWith('events.row_skipped', { id: badRow.id, problems: ['category'] });
  });

  it('reports a failed read as unavailable', async () => {
    const order = vi.fn().mockResolvedValue(FAILED);
    installV2Supabase({ events: { select: vi.fn(() => ({ order })) } });

    await expect(listEvents()).rejects.toBeInstanceOf(UnavailableError);
  });

  it('reads an online event and its colours', async () => {
    const online = {
      ...GOOD_ROW,
      format: 'online',
      building_code: null,
      room: null,
      meeting_url: 'https://meet.google.com/abc-defg-hij',
      highlights: ['speaker_series'],
      primary_colour: '#b1e0ff',
    };
    const order = vi.fn().mockResolvedValue({ data: [online], error: null });
    installV2Supabase({ events: { select: vi.fn(() => ({ order })) } });

    expect(await listEvents()).toEqual([
      {
        ...EVENT,
        format: 'online',
        buildingCode: null,
        room: null,
        meetingUrl: 'https://meet.google.com/abc-defg-hij',
        highlights: ['speaker_series'],
        primaryColour: '#b1e0ff',
      },
    ]);
  });

  it("shows the event's poster as its cover photo", async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ ...GOOD_ROW, poster_path: OLD_PATH }], error: null });
    installV2Supabase({ events: { select: vi.fn(() => ({ order })) } });

    expect(await listEvents()).toEqual([{ ...EVENT, posterPath: OLD_PATH, pictureUrl: OLD_PICTURE }]);
  });

  it('leaves out a row with a highlight the admin does not know', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const order = vi.fn().mockResolvedValue({ data: [{ ...GOOD_ROW, highlights: ['pizza-party'] }], error: null });
    installV2Supabase({ events: { select: vi.fn(() => ({ order })) } });

    expect(await listEvents()).toEqual([]);
    expect(warn).toHaveBeenCalledWith('events.row_skipped', { id: GOOD_ROW.id, problems: ['highlights.0'] });
  });
});

describe('getEvent', () => {
  it('returns the event', async () => {
    installV2Supabase({
      events: {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue({ data: GOOD_ROW, error: null }) })),
        })),
      },
    });

    expect(await getEvent(EVENT.id)).toEqual(EVENT);
  });

  it('returns null when there is no such event', async () => {
    installV2Supabase({
      events: { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) })) })) },
    });

    expect(await getEvent(EVENT.id)).toBeNull();
  });

  it('returns null for an id that is not an id, without asking Supabase', async () => {
    const from = installV2Supabase({ events: eventsTable() });

    expect(await getEvent('not-an-id')).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it('fails, rather than saying "not found", when the read fails or the row is malformed', async () => {
    installV2Supabase({
      events: {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue(FAILED) })),
        })),
      },
    });
    await expect(getEvent(EVENT.id)).rejects.toBeInstanceOf(UnavailableError);

    vi.spyOn(console, 'warn').mockImplementation(() => {});
    installV2Supabase({
      events: {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: { ...GOOD_ROW, stream_url: 'not a url' }, error: null }),
          })),
        })),
      },
    });
    await expect(getEvent(EVENT.id)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('createEvent', () => {
  it('saves the fields as v2 columns, with no picture', async () => {
    const insert = vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) }));
    installV2Supabase({ events: { insert } });

    await createEvent(FIELDS, KEEP);

    expect(insert).toHaveBeenCalledWith({
      title: 'Hack Night',
      date: '2026-12-01',
      description: null,
      category: 'social',
      start_time: '19:30:00',
      end_time: null,
      format: 'in_person',
      building_code: 'BA',
      room: '110',
      meeting_url: null,
      stream_url: null,
      highlights: ['food', 'drinks'],
      dress_code: null,
      primary_colour: '#ff9770',
      secondary_colour: '#b794ff',
    });
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('says the link name is taken, on the slug field, when another event uses it', async () => {
    installV2Supabase({ events: { insert: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SLUG_TAKEN) })) } });

    const failure = createEvent({ ...FIELDS, slug: 'hack-night-2026' }, KEEP);

    await expect(failure).rejects.toBeInstanceOf(ConflictError);
    await expect(failure).rejects.toMatchObject({ field: 'slug', message: expect.stringContaining('already used') });
  });

  it("saves the event, then uploads a cover photo under its id and saves it as the event's poster", async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ events: eventsTable({ update }) });

    await createEvent(FIELDS, REPLACE);

    expect(uploadImage).toHaveBeenCalledWith(BUCKETS.events, NEW_IMAGE, `${EVENT.id}/photos`);
    expect(update).toHaveBeenCalledWith({ poster_path: NEW_PATH });
  });

  it.each([
    ['Supabase errors', FAILED],
    ['nothing was saved', NOTHING_SAVED],
  ])('fails when %s on insert', async (_, result) => {
    installV2Supabase({ events: { insert: vi.fn(() => ({ select: vi.fn().mockResolvedValue(result) })) } });

    await expect(createEvent(FIELDS, KEEP)).rejects.toThrow('"Hack Night" couldn\'t be saved.');
  });

  it('rolls the event back when the cover photo cannot be saved', async () => {
    const eventDelete = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) }));
    installV2Supabase({
      events: eventsTable({
        update: vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(FAILED) })) })),
        delete: eventDelete,
      }),
    });

    await expect(createEvent(FIELDS, REPLACE)).rejects.toThrow("The picture couldn't be saved.");
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.events, NEW_PATH);
    expect(eventDelete).toHaveBeenCalled();
  });
});

describe('updateEvent', () => {
  const withPicture: Event = { ...EVENT, posterPath: OLD_PATH, pictureUrl: OLD_PICTURE };

  it('sends only the changed fields and leaves the picture alone', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ events: { update } });

    await updateEvent(withPicture, { room: '201' }, KEEP);

    expect(update).toHaveBeenCalledWith({ room: '201' });
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('says the link name is taken when renaming to one another event uses', async () => {
    installV2Supabase({ events: { update: vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SLUG_TAKEN) })) })) } });

    await expect(updateEvent(EVENT, { slug: 'lcs-spooktacular-2026' }, KEEP)).rejects.toBeInstanceOf(ConflictError);
  });

  it('turns an event online: no building or room, a meeting link', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ events: { update } });

    await updateEvent(EVENT, { format: 'online', buildingCode: null, room: null, meetingUrl: 'https://zoom.us/j/123' }, KEEP);

    expect(update).toHaveBeenCalledWith({ format: 'online', building_code: null, room: null, meeting_url: 'https://zoom.us/j/123' });
  });

  it("replaces the cover photo on the event's poster and deletes the old file", async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ events: eventsTable({ update }) });

    await updateEvent(withPicture, {}, REPLACE);

    expect(uploadImage).toHaveBeenCalledWith(BUCKETS.events, NEW_IMAGE, `${EVENT.id}/photos`);
    expect(update).toHaveBeenCalledWith({ poster_path: NEW_PATH });
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.events, OLD_PATH);
  });

  it('keeps the old file, and deletes the new upload, when the poster cannot be saved', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(NOTHING_SAVED) })) }));
    installV2Supabase({ events: eventsTable({ update }) });

    await expect(updateEvent(withPicture, {}, REPLACE)).rejects.toThrow("The picture couldn't be saved.");
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.events, NEW_PATH);
    expect(removeImage).not.toHaveBeenCalledWith(BUCKETS.events, OLD_PATH);
  });

  it("clears the event's poster and deletes the file", async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ events: eventsTable({ update }) });

    await updateEvent(withPicture, {}, REMOVE);

    expect(update).toHaveBeenCalledWith({ poster_path: null });
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.events, OLD_PATH);
  });
});

describe('deleteEvent', () => {
  it('deletes the event, then its cover file', async () => {
    const eq = vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) }));
    installV2Supabase({ events: { delete: vi.fn(() => ({ eq })) } });

    await deleteEvent({ ...EVENT, posterPath: OLD_PATH, pictureUrl: OLD_PICTURE });

    expect(eq).toHaveBeenCalledWith('id', EVENT.id);
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.events, OLD_PATH);
  });

  it('deletes an event with no picture without touching storage', async () => {
    installV2Supabase({ events: eventsTable() });

    await deleteEvent(EVENT);

    expect(removeImage).not.toHaveBeenCalled();
  });
});

describe('importEvents', () => {
  const ROW = {
    title: 'Hack Night',
    date: '2026-12-01',
    description: null,
    category: 'social',
    slug: undefined,
    start_time: '19:30:00',
    end_time: null,
    format: 'in_person',
    building_code: 'BA',
    room: '110',
    meeting_url: null,
    stream_url: null,
    highlights: ['food', 'drinks'],
    dress_code: null,
    primary_colour: '#ff9770',
    secondary_colour: '#b794ff',
  };

  it('saves the new and changed events in one call, all or nothing', async () => {
    const rpc = installV2Rpc({ error: null });

    await importEvents({ added: [FIELDS], changed: [{ id: EVENT.id, fields: { ...FIELDS, slug: 'hack-night-2026' } }] });

    expect(rpc).toHaveBeenCalledWith('import_events', {
      new_rows: [ROW],
      changed_rows: [{ id: EVENT.id, ...ROW, slug: 'hack-night-2026' }],
    });
  });

  it('says nothing was changed when the import is refused', async () => {
    installV2Rpc({ error: { message: 'Only 0 of 1 changed events could be saved.' } });

    await expect(importEvents({ added: [], changed: [{ id: EVENT.id, fields: FIELDS }] })).rejects.toThrow(
      new UnavailableError("The import couldn't be saved, so nothing was changed."),
    );
  });

  it('says two events would share a slug when the database refuses one', async () => {
    installV2Rpc(SLUG_TAKEN);

    await expect(importEvents({ added: [FIELDS], changed: [] })).rejects.toThrow(
      new UnavailableError('Two events would have the same slug, so nothing was changed. Give each its own.'),
    );
  });
});
