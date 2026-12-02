import { setGuestEvents } from '../../../src/lib/data/event-hosts';
import { UnavailableError } from '../../../src/lib/server/errors';
import {
  createGuest,
  deleteGuest,
  getGuest,
  getGuestUses,
  importGuests,
  listGuestBook,
  listGuests,
  updateGuest,
} from '../../../src/lib/data/guests';
import type { PictureChange } from '../../../src/lib/ui/images';
import { BUCKETS, removeImage, uploadImage } from '../../../src/lib/server/storage';
import type { Guest } from '../../../src/types/guest';
import { installV2Rpc, installV2Supabase, STORAGE_BASE } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');
vi.mock('../../../src/lib/data/event-hosts');
vi.mock('../../../src/lib/server/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/lib/server/storage')>()),
  uploadImage: vi.fn(),
  removeImage: vi.fn(),
}));

const GOOD_ROW = {
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  name: 'Jordan Smith',
  title: 'Guest Speaker',
  company_id: null,
  picture_path: 'jordan.jpg',
  link_url: 'https://example.com/jordan',
};

const GUEST: Guest = {
  id: GOOD_ROW.id,
  name: 'Jordan Smith',
  title: 'Guest Speaker',
  companyId: null,
  picturePath: GOOD_ROW.picture_path,
  pictureUrl: `${STORAGE_BASE}/${BUCKETS.guests}/${GOOD_ROW.picture_path}`,
  linkUrl: 'https://example.com/jordan',
};

const FIELDS = { name: GUEST.name, title: GUEST.title, companyId: GUEST.companyId, linkUrl: GUEST.linkUrl };
const EVENT_ID = '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b';
const SHOPIFY = { id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', name: 'Shopify', colour: '#95bf47' };

const NEW_PHOTO = { file: new File(['x'], 'photo.jpg', { type: 'image/jpeg' }), extension: 'jpg' };
const NEW_PATH = 'jordan-new.jpg';
const KEEP: PictureChange = { kind: 'keep' };
const REPLACE: PictureChange = { kind: 'replace', image: NEW_PHOTO };
const REMOVE: PictureChange = { kind: 'remove' };

const SAVED = { data: [{ id: GUEST.id }], error: null };
const FAILED = { data: null, error: { message: 'boom' } };

beforeEach(() => {
  vi.mocked(uploadImage).mockResolvedValue(NEW_PATH);
});

describe('listGuests', () => {
  it('turns rows into guests, sorted by name', async () => {
    const order = vi.fn().mockResolvedValue({ data: [GOOD_ROW], error: null });
    installV2Supabase({ guests: { select: vi.fn(() => ({ order })) } });

    expect(await listGuests()).toEqual([GUEST]);
  });

  it('leaves out a malformed row', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const badRow = { ...GOOD_ROW, id: 'not-a-uuid' };
    const order = vi.fn().mockResolvedValue({ data: [GOOD_ROW, badRow], error: null });
    installV2Supabase({ guests: { select: vi.fn(() => ({ order })) } });

    expect((await listGuests()).map((guest) => guest.id)).toEqual([GOOD_ROW.id]);
    expect(warn).toHaveBeenCalledWith('guests.row_skipped', expect.any(Object));
  });

  it('reports a failed read as unavailable', async () => {
    const order = vi.fn().mockResolvedValue(FAILED);
    installV2Supabase({ guests: { select: vi.fn(() => ({ order })) } });

    await expect(listGuests()).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('listGuestBook', () => {
  const BOOK_ROW = {
    ...GOOD_ROW,
    company_id: SHOPIFY.id,
    companies: SHOPIFY,
    event_hosts: [{ events: { date: '2025-03-12' } }, { events: { date: '2026-11-19' } }],
    photo_guests: [{ count: 3 }],
  };

  it('turns rows into lines with the company, the counts and the day they last spoke', async () => {
    const order = vi.fn().mockResolvedValue({ data: [BOOK_ROW], error: null });
    installV2Supabase({ guests: { select: vi.fn(() => ({ order })) } });

    expect(await listGuestBook()).toEqual([
      {
        guest: { ...GUEST, companyId: SHOPIFY.id },
        company: SHOPIFY,
        events: 2,
        photos: 3,
        lastSpoke: '2026-11-19',
      },
    ]);
    expect(order).toHaveBeenCalledWith('name');
  });

  it('leaves out a malformed row', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const order = vi.fn().mockResolvedValue({ data: [BOOK_ROW, { ...BOOK_ROW, event_hosts: 'lots' }], error: null });
    installV2Supabase({ guests: { select: vi.fn(() => ({ order })) } });

    expect(await listGuestBook()).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith('guests.row_skipped', expect.any(Object));
  });

  it('reports a failed read as unavailable, not an empty book', async () => {
    const order = vi.fn().mockResolvedValue(FAILED);
    installV2Supabase({ guests: { select: vi.fn(() => ({ order })) } });

    await expect(listGuestBook()).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('getGuestUses', () => {
  const usesFor = (result: unknown) =>
    installV2Supabase({
      guests: { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue(result) })) })) },
    });

  it('lists the events they host and counts their photos', async () => {
    const event = { id: '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b', title: 'Meet the Professionals', date: '2026-11-19' };
    usesFor({ data: { event_hosts: [{ events: event }], photo_guests: [{ count: 2 }] }, error: null });

    expect(await getGuestUses(GUEST.id)).toEqual({ events: [event], photos: 2 });
  });

  it('reports a failed read as unavailable', async () => {
    usesFor(FAILED);

    await expect(getGuestUses(GUEST.id)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('getGuest', () => {
  it('returns the guest', async () => {
    installV2Supabase({
      guests: {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue({ data: GOOD_ROW, error: null }) })),
        })),
      },
    });

    expect(await getGuest(GUEST.id)).toEqual(GUEST);
  });

  it('returns null when there is no such guest', async () => {
    installV2Supabase({
      guests: { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) })) })) },
    });

    expect(await getGuest(GUEST.id)).toBeNull();
  });

  it('returns null for an invalid id without asking Supabase', async () => {
    const from = installV2Supabase({ guests: { select: vi.fn() } });

    expect(await getGuest('not-an-id')).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });
});

describe('createGuest', () => {
  it('saves the guest fields with no picture', async () => {
    const insert = vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) }));
    installV2Supabase({ guests: { insert } });

    expect(await createGuest(FIELDS, KEEP, [])).toBe(GUEST.id);

    expect(insert).toHaveBeenCalledWith({
      name: GUEST.name,
      title: GUEST.title,
      company_id: null,
      link_url: GUEST.linkUrl,
      picture_path: null,
    });
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('saves the guest and uploads a photo', async () => {
    const insert = vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) }));
    installV2Supabase({ guests: { insert } });

    await createGuest(FIELDS, REPLACE, []);

    expect(uploadImage).toHaveBeenCalledWith(BUCKETS.guests, NEW_PHOTO);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ picture_path: NEW_PATH }));
  });

  it('puts the new guest on their events', async () => {
    installV2Supabase({ guests: { insert: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) } });

    await createGuest(FIELDS, KEEP, [EVENT_ID]);

    expect(setGuestEvents).toHaveBeenCalledWith(GUEST.id, [EVENT_ID]);
  });

  it('takes the guest and their photo away again when their events fail, so a retry makes no second copy', async () => {
    vi.mocked(setGuestEvents).mockRejectedValueOnce(new UnavailableError("The host couldn't be added."));
    const removed = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) }));
    const insert = vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) }));
    installV2Supabase({ guests: { insert, delete: removed } });

    await expect(createGuest(FIELDS, REPLACE, [EVENT_ID])).rejects.toThrow("Jordan Smith couldn't be saved.");
    expect(removed).toHaveBeenCalled();
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.guests, NEW_PATH);
  });

  it('fails when the insert fails', async () => {
    installV2Supabase({ guests: { insert: vi.fn(() => ({ select: vi.fn().mockResolvedValue(FAILED) })) } });

    await expect(createGuest(FIELDS, KEEP, [])).rejects.toThrow(
      "Jordan Smith couldn't be saved."
    );
  });

  it('removes uploaded photo if the insert fails', async () => {
    installV2Supabase({ guests: { insert: vi.fn(() => ({ select: vi.fn().mockResolvedValue(FAILED) })) } });

    await expect(createGuest(FIELDS, REPLACE, [])).rejects.toThrow();
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.guests, NEW_PATH);
  });
});

describe('updateGuest', () => {
  it('saves only the changed fields and keeps the picture', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ guests: { update } });

    await updateGuest(GUEST, { title: 'New Title' }, KEEP);

    // Only the title: the link and everything else stay as they were.
    expect(update).toHaveBeenCalledWith({ title: 'New Title' });
    expect(uploadImage).not.toHaveBeenCalled();
  });

  it('saves nothing to the guest row when only their events changed', async () => {
    const update = vi.fn();
    installV2Supabase({ guests: { update } });

    await updateGuest(GUEST, {}, KEEP);

    expect(update).not.toHaveBeenCalled();
  });

  it('saves a new company', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ guests: { update } });

    await updateGuest(GUEST, { companyId: SHOPIFY.id }, KEEP);

    expect(update).toHaveBeenCalledWith({ company_id: SHOPIFY.id });
  });

  it('replaces the photo and deletes the old one', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ guests: { update } });

    await updateGuest(GUEST, {}, REPLACE);

    expect(uploadImage).toHaveBeenCalledWith(BUCKETS.guests, NEW_PHOTO);
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.guests, GUEST.picturePath);
  });

  it('removes the photo', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ guests: { update } });

    await updateGuest(GUEST, {}, REMOVE);

    expect(update).toHaveBeenCalledWith(expect.objectContaining({ picture_path: null }));
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.guests, GUEST.picturePath);
  });
});

describe('deleteGuest', () => {
  it('deletes the guest and their photo', async () => {
    const eq = vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) }));
    installV2Supabase({ guests: { delete: vi.fn(() => ({ eq })) } });

    await deleteGuest(GUEST);

    expect(removeImage).toHaveBeenCalledWith(BUCKETS.guests, GUEST.picturePath);
  });

  it('deletes a guest with no photo', async () => {
    const eq = vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) }));
    installV2Supabase({ guests: { delete: vi.fn(() => ({ eq })) } });

    await deleteGuest({ ...GUEST, picturePath: null });

    expect(removeImage).not.toHaveBeenCalled();
  });

  it('fails when the delete fails', async () => {
    installV2Supabase({ guests: { delete: vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(FAILED) })) })) } });

    await expect(deleteGuest(GUEST)).rejects.toThrow("Jordan Smith couldn't be deleted.");
  });
});

describe('importGuests', () => {
  it('saves the new and changed guests in one call, all or nothing, and never their headshots', async () => {
    const rpc = installV2Rpc({ error: null });

    await importGuests({ added: [FIELDS], changed: [{ id: GUEST.id, fields: { ...FIELDS, companyId: SHOPIFY.id } }] });

    const row = { name: 'Jordan Smith', title: 'Guest Speaker', company_id: null, link_url: 'https://example.com/jordan' };
    expect(rpc).toHaveBeenCalledWith('import_guests', {
      new_rows: [row],
      changed_rows: [{ id: GUEST.id, ...row, company_id: SHOPIFY.id }],
    });
  });

  it('says nothing was changed when the database refuses the import', async () => {
    installV2Rpc({ error: { message: 'Only 0 of 1 changed guests could be saved.' } });

    await expect(importGuests({ added: [], changed: [{ id: GUEST.id, fields: FIELDS }] })).rejects.toThrow(
      new UnavailableError("The import couldn't be saved, so nothing was changed."),
    );
  });
});
