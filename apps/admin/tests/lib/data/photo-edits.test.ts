import { deletePhotos, getPhoto, reorderPhotos, savePhoto, tagGuest, updatePhotos } from '../../../src/lib/data/photos';
import { getSupabase } from '../../../src/lib/server/supabase';
import { BUCKETS, removeImage } from '../../../src/lib/server/storage';
import type { Photo } from '../../../src/types/photo';
import { installV2Supabase, STORAGE_BASE } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');
vi.mock('../../../src/lib/server/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/lib/server/storage')>()),
  removeImage: vi.fn(),
}));

const STEPHANIE = '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a';
const KANWAR = '6e5d4c3b-2a1f-4e0d-9c8b-7a6f5e4d3c2b';

const ROW = {
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  path: 'panel.jpg',
  alt: null,
  event_id: null,
  is_team_photo: false,
  on_event_page: false,
  width: 2400,
  height: 1600,
  focus_x: 0.5,
  focus_y: 0.5,
  sort_order: 0,
  team_sort_order: 0,
  created_at: '2026-11-19T23:10:00.123456+00:00',
  photo_guests: [{ guest_id: STEPHANIE, sort_order: 1 }],
};

const PHOTO: Photo = {
  id: ROW.id,
  path: 'panel.jpg',
  url: `${STORAGE_BASE}/${BUCKETS.photos}/panel.jpg`,
  description: null,
  eventId: null,
  isTeamPhoto: false,
  onEventPage: false,
  width: 2400,
  height: 1600,
  focus: { x: 0.5, y: 0.5 },
  guestOrder: { [STEPHANIE]: 1 },
  galleryOrder: 0,
  teamOrder: 0,
  createdAt: '2026-11-19T23:10:00.123456+00:00',
};
const OTHER: Photo = { ...PHOTO, id: '2d8b1e4f-9c63-4f7d-8e5a-4b3c2d1e0f9a', path: 'line.jpg' };

describe('getPhoto', () => {
  it('reads one photo', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: ROW, error: null });
    installV2Supabase({ photos: { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) })) } });

    expect(await getPhoto(ROW.id)).toEqual(PHOTO);
  });

  it('is null for an id that is not an id, without asking Supabase', async () => {
    const from = installV2Supabase({});

    expect(await getPhoto('not-an-id')).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it('fails as unavailable when the saved photo cannot be read', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { ...ROW, width: 0 }, error: null });
    installV2Supabase({ photos: { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) })) } });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(getPhoto(ROW.id)).rejects.toThrow("This photo has saved data the admin can't read.");
  });
});

describe('updatePhotos', () => {
  it('changes every photo in one statement', async () => {
    const select = vi.fn().mockResolvedValue({ data: [{ id: PHOTO.id }, { id: OTHER.id }], error: null });
    const inIds = vi.fn(() => ({ select }));
    const update = vi.fn(() => ({ in: inIds }));
    installV2Supabase({ photos: { update } });

    await updatePhotos([PHOTO.id, OTHER.id], { isTeamPhoto: true });

    expect(update).toHaveBeenCalledWith(expect.objectContaining({ is_team_photo: true }));
    expect(inIds).toHaveBeenCalledWith('id', [PHOTO.id, OTHER.id]);
  });

  it('fails when some of the photos were not changed', async () => {
    const select = vi.fn().mockResolvedValue({ data: [{ id: PHOTO.id }], error: null });
    installV2Supabase({ photos: { update: vi.fn(() => ({ in: vi.fn(() => ({ select })) })) } });

    await expect(updatePhotos([PHOTO.id, OTHER.id], { eventId: null })).rejects.toThrow(
      "The photos couldn't be changed.",
    );
  });
});

describe('tagGuest', () => {
  it('tags the guest in every photo, leaving existing tags alone', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    installV2Supabase({ photo_guests: { upsert } });

    await tagGuest([PHOTO.id, OTHER.id], KANWAR);

    expect(upsert).toHaveBeenCalledWith(
      [
        { photo_id: PHOTO.id, guest_id: KANWAR },
        { photo_id: OTHER.id, guest_id: KANWAR },
      ],
      { onConflict: 'photo_id,guest_id', ignoreDuplicates: true },
    );
  });

  it('fails when the tags are refused', async () => {
    installV2Supabase({ photo_guests: { upsert: vi.fn().mockResolvedValue({ error: { message: 'denied' } }) } });

    await expect(tagGuest([PHOTO.id], KANWAR)).rejects.toThrow("The guest couldn't be tagged.");
  });
});

describe('savePhoto', () => {
  it('saves the fields and the focus point, then adds and takes off guests', async () => {
    const saved = vi.fn().mockResolvedValue({ data: [{ id: PHOTO.id }], error: null });
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: saved })) }));
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const removeIn = vi.fn().mockResolvedValue({ error: null });
    const removeEq = vi.fn(() => ({ in: removeIn }));
    installV2Supabase({ photos: { update }, photo_guests: { upsert, delete: vi.fn(() => ({ eq: removeEq })) } });

    await savePhoto(PHOTO, {
      description: 'The panel',
      eventId: null,
      isTeamPhoto: true,
      onEventPage: false,
      focus: { x: 0.4, y: 0.3 },
      guestIds: [KANWAR],
    });

    expect(update).toHaveBeenCalledWith({
      alt: 'The panel',
      event_id: null,
      is_team_photo: true,
      on_event_page: false,
      focus_x: 0.4,
      focus_y: 0.3,
    });
    expect(upsert).toHaveBeenCalledWith([{ photo_id: PHOTO.id, guest_id: KANWAR }], expect.any(Object));
    expect(removeEq).toHaveBeenCalledWith('photo_id', PHOTO.id);
    expect(removeIn).toHaveBeenCalledWith('guest_id', [STEPHANIE]);
  });

  it('fails without touching the guests when the photo is refused', async () => {
    const upsert = vi.fn();
    const refused = vi.fn().mockResolvedValue({ data: [], error: null });
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: refused })) }));
    installV2Supabase({ photos: { update }, photo_guests: { upsert } });

    await expect(savePhoto(PHOTO, { ...PHOTO, guestIds: [KANWAR] })).rejects.toThrow("The photo couldn't be saved.");
    expect(upsert).not.toHaveBeenCalled();
  });
});

describe('deletePhotos', () => {
  it('deletes the photos, then their files', async () => {
    const select = vi.fn().mockResolvedValue({ data: [{ id: PHOTO.id }, { id: OTHER.id }], error: null });
    installV2Supabase({ photos: { delete: vi.fn(() => ({ in: vi.fn(() => ({ select })) })) } });

    await deletePhotos([PHOTO, OTHER]);

    expect(removeImage).toHaveBeenCalledWith(BUCKETS.photos, 'panel.jpg');
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.photos, 'line.jpg');
  });

  it('keeps the files when the delete is refused', async () => {
    const select = vi.fn().mockResolvedValue({ data: [], error: null });
    installV2Supabase({ photos: { delete: vi.fn(() => ({ in: vi.fn(() => ({ select })) })) } });

    await expect(deletePhotos([PHOTO])).rejects.toThrow("The photos couldn't be deleted.");
    expect(removeImage).not.toHaveBeenCalled();
  });
});

describe('reorderPhotos', () => {
  /** A client whose v2 database functions answer with `result`. */
  function installRpc(result: { error: unknown }) {
    const rpc = vi.fn().mockResolvedValue(result);
    vi.mocked(getSupabase).mockReturnValue({ schema: vi.fn(() => ({ rpc })) } as unknown as ReturnType<typeof getSupabase>);
    return rpc;
  }

  it("saves an event's gallery order through its database function", async () => {
    const rpc = installRpc({ error: null });
    await reorderPhotos({ kind: 'event', eventId: 'event-1' }, [OTHER.id, PHOTO.id]);
    expect(rpc).toHaveBeenCalledWith('reorder_event_photos', { for_event: 'event-1', photo_ids: [OTHER.id, PHOTO.id] });
  });

  it('saves the team credits order', async () => {
    const rpc = installRpc({ error: null });
    await reorderPhotos({ kind: 'team' }, [PHOTO.id]);
    expect(rpc).toHaveBeenCalledWith('reorder_team_photos', { photo_ids: [PHOTO.id] });
  });

  it("saves a speaker's photo order", async () => {
    const rpc = installRpc({ error: null });
    await reorderPhotos({ kind: 'guest', guestId: KANWAR }, [PHOTO.id]);
    expect(rpc).toHaveBeenCalledWith('reorder_guest_photos', { for_guest: KANWAR, photo_ids: [PHOTO.id] });
  });

  it('fails as unavailable when the order is refused', async () => {
    installRpc({ error: { message: 'Only 1 of the 2 photos could be put in order.' } });
    await expect(reorderPhotos({ kind: 'team' }, [PHOTO.id, OTHER.id])).rejects.toThrow("The new order couldn't be saved.");
  });
});
