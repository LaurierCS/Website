/** Tests reading and changing the home page's settings: drawing, the sticky note and the room poster. */
import {
  getHomeSettings,
  setDrawingOn,
  setRoomPoster,
  setStickyLines,
} from '../../../src/lib/data/home-settings';
import { UnavailableError } from '../../../src/lib/server/errors';
import { removeImage, uploadImage } from '../../../src/lib/server/storage';
import { installV2Supabase, STORAGE_BASE } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');
vi.mock('../../../src/lib/server/storage', async (original) => ({
  ...(await original<typeof import('../../../src/lib/server/storage')>()),
  uploadImage: vi.fn(),
  removeImage: vi.fn(),
}));

const ROW = { drawing_on: true, sticky_lines: ['Go to Game Night', 'Update my resume'], room_poster_path: null };
const POSTER = { file: new File(['x'], 'hack.png', { type: 'image/png' }), extension: 'png' };

describe('getHomeSettings', () => {
  function installRead(result: Readonly<{ data: unknown; error: unknown }>) {
    const maybeSingle = vi.fn().mockResolvedValue(result);
    installV2Supabase({ home_settings: { select: vi.fn(() => ({ maybeSingle })) } });
  }

  it('reads the settings, with no poster meaning the default', async () => {
    installRead({ data: ROW, error: null });

    expect(await getHomeSettings()).toEqual({
      drawingOn: true,
      stickyLines: ['Go to Game Night', 'Update my resume'],
      roomPosterPath: null,
      roomPosterUrl: null,
    });
  });

  it("gives a chosen poster's public link", async () => {
    installRead({ data: { ...ROW, room_poster_path: 'room-poster/abc.png' }, error: null });

    expect((await getHomeSettings()).roomPosterUrl).toBe(`${STORAGE_BASE}/site-media/room-poster/abc.png`);
  });

  it('reports a failed read, a missing row and a row it cannot read as unavailable', async () => {
    installRead({ data: null, error: { message: 'boom' } });
    await expect(getHomeSettings()).rejects.toThrow("The home page's settings couldn't be loaded.");

    installRead({ data: null, error: null });
    await expect(getHomeSettings()).rejects.toBeInstanceOf(UnavailableError);

    installRead({ data: { ...ROW, sticky_lines: ['a', 'b', 'c', 'd'] }, error: null });
    await expect(getHomeSettings()).rejects.toThrow('They need fixing in Supabase.');
  });
});

/** An `update().eq().select()` on the settings row that answers `result`. */
function installUpdate(result: Readonly<{ data: unknown; error: unknown }> = { data: [{ id: true }], error: null }) {
  const select = vi.fn().mockResolvedValue(result);
  const eq = vi.fn(() => ({ select }));
  const update = vi.fn(() => ({ eq }));
  installV2Supabase({ home_settings: { update } });
  return { update, eq };
}

describe('setDrawingOn and setStickyLines', () => {
  it('update the one settings row', async () => {
    const { update, eq } = installUpdate();

    await setDrawingOn(false);
    expect(update).toHaveBeenCalledWith({ drawing_on: false });
    expect(eq).toHaveBeenCalledWith('id', true);

    await setStickyLines(['Go to Game Night']);
    expect(update).toHaveBeenCalledWith({ sticky_lines: ['Go to Game Night'] });
  });

  it('report a refusal, or no row changed, as unavailable', async () => {
    installUpdate({ data: null, error: { message: 'denied' } });
    await expect(setDrawingOn(true)).rejects.toThrow("Drawing couldn't be turned on.");

    installUpdate({ data: [], error: null });
    await expect(setStickyLines([])).rejects.toThrow("The sticky note couldn't be saved.");
  });
});

describe('setRoomPoster', () => {
  it('uploads the new poster, saves it, then deletes the one it replaced', async () => {
    vi.mocked(uploadImage).mockResolvedValue('room-poster/new.png');
    const { update } = installUpdate();

    await setRoomPoster(POSTER, 'room-poster/old.png');

    expect(uploadImage).toHaveBeenCalledWith('site-media', POSTER, 'room-poster');
    expect(update).toHaveBeenCalledWith({ room_poster_path: 'room-poster/new.png' });
    expect(removeImage).toHaveBeenCalledWith('site-media', 'room-poster/old.png');
  });

  it('deletes the new upload again when it cannot be saved, and keeps the old one', async () => {
    vi.mocked(uploadImage).mockResolvedValue('room-poster/new.png');
    installUpdate({ data: null, error: { message: 'denied' } });

    await expect(setRoomPoster(POSTER, 'room-poster/old.png')).rejects.toThrow("The poster couldn't be saved.");
    expect(removeImage).toHaveBeenCalledWith('site-media', 'room-poster/new.png');
    expect(removeImage).not.toHaveBeenCalledWith('site-media', 'room-poster/old.png');
  });

  it('puts the default back and deletes the old poster', async () => {
    const { update } = installUpdate();

    await setRoomPoster(null, 'room-poster/old.png');

    expect(uploadImage).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({ room_poster_path: null });
    expect(removeImage).toHaveBeenCalledWith('site-media', 'room-poster/old.png');
  });
});
