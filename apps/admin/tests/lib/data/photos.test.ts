import { listPhotos, uploadPhoto } from '../../../src/lib/data/photos';
import { BUCKETS, removeImage, uploadImage } from '../../../src/lib/server/storage';
import type { PreparedPhoto } from '../../../src/lib/ui/prepare-photo';
import type { Photo } from '../../../src/types/photo';
import { installV2Supabase, STORAGE_BASE } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');
vi.mock('../../../src/lib/server/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/lib/server/storage')>()),
  uploadImage: vi.fn(),
  removeImage: vi.fn(),
}));

const EVENT_ID = '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b';
const GUEST_ID = '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a';

const GOOD_ROW = {
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  path: 'panel.jpg',
  alt: 'The panel, from the back',
  event_id: EVENT_ID,
  is_team_photo: true,
  on_event_page: false,
  width: 2400,
  height: 1109,
  focus_x: 0.4,
  focus_y: 0.3,
  sort_order: 2,
  team_sort_order: 5,
  created_at: '2026-11-19T23:10:00.123456+00:00',
  photo_guests: [{ guest_id: GUEST_ID, sort_order: 1 }],
};

const PHOTO: Photo = {
  id: GOOD_ROW.id,
  path: 'panel.jpg',
  url: `${STORAGE_BASE}/${BUCKETS.photos}/panel.jpg`,
  description: 'The panel, from the back',
  eventId: EVENT_ID,
  isTeamPhoto: true,
  onEventPage: false,
  width: 2400,
  height: 1109,
  focus: { x: 0.4, y: 0.3 },
  guestOrder: { [GUEST_ID]: 1 },
  galleryOrder: 2,
  teamOrder: 5,
  createdAt: '2026-11-19T23:10:00.123456+00:00',
};

const PREPARED: PreparedPhoto = {
  image: { file: new File(['x'], 'photo.jpg', { type: 'image/jpeg' }), extension: 'jpg' },
  width: 2400,
  height: 1600,
};
const NEW_PATH = 'new-photo.jpg';
const NEW_ID = '8a7b6c5d-4e3f-4a1b-9c8d-7e6f5a4b3c2d';

/** A `photos` table whose insert answers with `inserted`, and whose delete is recorded. */
function photosTable(inserted: unknown) {
  const single = vi.fn().mockResolvedValue(inserted);
  const insert = vi.fn(() => ({ select: vi.fn(() => ({ single })) }));
  const deleteEq = vi.fn().mockResolvedValue({ error: null });
  return { insert, delete: vi.fn(() => ({ eq: deleteEq })), deleteEq };
}

beforeEach(() => {
  vi.mocked(uploadImage).mockResolvedValue(NEW_PATH);
});

describe('listPhotos', () => {
  it('turns rows into photos, newest first', async () => {
    const order = vi.fn().mockResolvedValue({ data: [GOOD_ROW], error: null });
    installV2Supabase({ photos: { select: vi.fn(() => ({ order })) } });

    expect(await listPhotos()).toEqual([PHOTO]);
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('leaves out a row it cannot read, and logs it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const badRow = { ...GOOD_ROW, id: '2d8b1e4f-9c63-4f7d-8e5a-4b3c2d1e0f9a', focus_x: 3 };
    const order = vi.fn().mockResolvedValue({ data: [GOOD_ROW, badRow], error: null });
    installV2Supabase({ photos: { select: vi.fn(() => ({ order })) } });

    expect((await listPhotos()).map((photo) => photo.id)).toEqual([GOOD_ROW.id]);
    expect(warn).toHaveBeenCalledWith('photos.row_skipped', expect.objectContaining({ id: badRow.id }));
  });

  it('fails as unavailable when the read fails, never as no photos', async () => {
    const order = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } });
    installV2Supabase({ photos: { select: vi.fn(() => ({ order })) } });

    await expect(listPhotos()).rejects.toThrow('Photos could not be loaded.');
  });
});

describe('uploadPhoto', () => {
  it('uploads the file and saves it with its size and the batch settings', async () => {
    const photos = photosTable({ data: { id: NEW_ID }, error: null });
    installV2Supabase({ photos });

    await uploadPhoto(PREPARED, { eventId: EVENT_ID, isTeamPhoto: true, onEventPage: false, guestId: null });

    expect(uploadImage).toHaveBeenCalledWith(BUCKETS.photos, PREPARED.image);
    expect(photos.insert).toHaveBeenCalledWith({
      path: NEW_PATH,
      width: 2400,
      height: 1600,
      event_id: EVENT_ID,
      is_team_photo: true,
      on_event_page: false,
    });
  });

  it('tags the guest when the batch has one', async () => {
    const tags = { insert: vi.fn().mockResolvedValue({ error: null }) };
    installV2Supabase({ photos: photosTable({ data: { id: NEW_ID }, error: null }), photo_guests: tags });

    await uploadPhoto(PREPARED, { eventId: null, isTeamPhoto: false, onEventPage: false, guestId: GUEST_ID });

    expect(tags.insert).toHaveBeenCalledWith({ photo_id: NEW_ID, guest_id: GUEST_ID });
  });

  it('deletes the uploaded file when the row is refused', async () => {
    installV2Supabase({ photos: photosTable({ data: null, error: { message: 'denied' } }) });

    await expect(uploadPhoto(PREPARED, { eventId: null, isTeamPhoto: false, onEventPage: false, guestId: null })).rejects.toThrow(
      "The photo couldn't be saved.",
    );
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.photos, NEW_PATH);
  });

  it('undoes the photo when the guest tag is refused, so nothing is half saved', async () => {
    const photos = photosTable({ data: { id: NEW_ID }, error: null });
    const tags = { insert: vi.fn().mockResolvedValue({ error: { message: 'denied' } }) };
    installV2Supabase({ photos, photo_guests: tags });

    await expect(uploadPhoto(PREPARED, { eventId: null, isTeamPhoto: false, onEventPage: false, guestId: GUEST_ID })).rejects.toThrow(
      "The photo couldn't be tagged with the guest, so it wasn't saved.",
    );
    expect(photos.deleteEq).toHaveBeenCalledWith('id', NEW_ID);
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.photos, NEW_PATH);
  });

  it('keeps the file when the photo row could not be undone, so the row never points at nothing', async () => {
    const photos = photosTable({ data: { id: NEW_ID }, error: null });
    photos.deleteEq.mockResolvedValue({ error: { message: 'down' } });
    installV2Supabase({ photos, photo_guests: { insert: vi.fn().mockResolvedValue({ error: { message: 'denied' } }) } });

    await expect(uploadPhoto(PREPARED, { eventId: null, isTeamPhoto: false, onEventPage: false, guestId: GUEST_ID })).rejects.toThrow();
    expect(removeImage).not.toHaveBeenCalled();
  });
});
