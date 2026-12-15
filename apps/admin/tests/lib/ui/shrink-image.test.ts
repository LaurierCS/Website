import imageCompression from 'browser-image-compression';
import { shrinkImage } from '../../../src/lib/ui/shrink-image';

vi.mock('browser-image-compression', () => ({ default: vi.fn() }));

const image = (type = 'image/jpeg') => ({
  file: new File(['original'], `picture.${type === 'image/png' ? 'png' : 'jpg'}`, { type }),
  extension: type === 'image/png' ? 'png' : 'jpg',
});

describe('shrinkImage', () => {
  beforeEach(() => vi.mocked(imageCompression).mockResolvedValue(new File(['webp'], 'picture.webp', { type: 'image/webp' })));

  it.each([
    ['event-media', 1200],
    ['event-photos', 1600],
    ['team-images', 800],
    ['guest-photos', 800],
    ['company-logos', 800],
    ['site-media', 800],
  ] as const)('converts %s to WebP with a %dpx longest side', async (bucket, maxWidthOrHeight) => {
    const original = image();

    const result = await shrinkImage(bucket, original);

    expect(imageCompression).toHaveBeenCalledWith(
      original.file,
      expect.objectContaining({ maxWidthOrHeight, fileType: 'image/webp', initialQuality: 0.8, useWebWorker: false }),
    );
    expect(result.extension).toBe('webp');
    expect(result.file.type).toBe('image/webp');
    expect(result.file.name).toBe('picture.webp');
  });

  it('preserves animated GIFs without sending them to the compressor', async () => {
    const original = image('image/gif');

    await expect(shrinkImage('team-images', original)).resolves.toBe(original);
    expect(imageCompression).not.toHaveBeenCalled();
  });

  it('does not fall back to uploading an original when conversion fails', async () => {
    vi.mocked(imageCompression).mockImplementationOnce(async () => { throw new Error('decode failed'); });

    await expect(shrinkImage('company-logos', image('image/png'))).rejects.toThrow('decode failed');
  });
});
