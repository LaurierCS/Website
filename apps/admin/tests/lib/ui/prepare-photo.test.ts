import imageCompression from 'browser-image-compression';
import { LONGEST_SIDE_PX, preparePhoto } from '../../../src/lib/ui/prepare-photo';

vi.mock('browser-image-compression', () => ({ default: vi.fn() }));

/** A shrunk JPEG of `bytes` bytes, as the compression library hands it back. */
function shrunkJpeg(bytes: number) {
  return new File([new Uint8Array(bytes)], 'shrunk.jpg', { type: 'image/jpeg' });
}

beforeEach(() => {
  // jsdom can't decode images, so measuring answers with a fixed landscape size.
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 2400, height: 1109, close: vi.fn() }));
});

afterEach(() => vi.unstubAllGlobals());

describe('preparePhoto', () => {
  it('shrinks the photo to a JPEG and measures it', async () => {
    vi.mocked(imageCompression).mockResolvedValue(shrunkJpeg(900_000));
    const original = new File([new Uint8Array(12)], 'IMG_4021.png', { type: 'image/png' });

    const prepared = await preparePhoto(original);

    expect(imageCompression).toHaveBeenCalledWith(
      original,
      expect.objectContaining({ maxWidthOrHeight: LONGEST_SIDE_PX, fileType: 'image/jpeg' }),
    );
    expect(prepared).toEqual({
      kind: 'ready',
      photo: { image: { file: expect.any(File), extension: 'jpg' }, width: 2400, height: 1109 },
    });
  });

  it("turns away a file that isn't a photo, naming it", async () => {
    const prepared = await preparePhoto(new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }));

    expect(prepared).toEqual({ kind: 'rejected', reason: expect.stringContaining("logo.svg isn't a photo we can use") });
    expect(imageCompression).not.toHaveBeenCalled();
  });

  it("says so when a photo can't be opened", async () => {
    vi.mocked(imageCompression).mockRejectedValue(new Error('decode failed'));

    const prepared = await preparePhoto(new File(['x'], 'broken.jpg', { type: 'image/jpeg' }));

    expect(prepared).toEqual({ kind: 'rejected', reason: expect.stringContaining("broken.jpg couldn't be opened") });
  });

  it('turns away a photo that is still too big once shrunk', async () => {
    vi.mocked(imageCompression).mockResolvedValue(shrunkJpeg(6 * 1024 * 1024));

    const prepared = await preparePhoto(new File(['x'], 'huge.jpg', { type: 'image/jpeg' }));

    expect(prepared).toEqual({ kind: 'rejected', reason: expect.stringContaining('up to 5 MB') });
  });
});
