import { CROP_SHAPES, cropPhoto } from '../../../src/lib/ui/crop-image';

const PHOTO = { file: new File(['x'], 'hack night.png', { type: 'image/png' }), extension: 'png' } as const;
const AREA = { x: 10, y: 20, width: 400, height: 500 };

// The test browser has no canvas or image decoder, so both are stand-ins that record what they are asked to draw.
function fakeCanvas(blob: Blob | null) {
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob: (done: (made: Blob | null) => void) => done(blob),
  };
  vi.spyOn(document, 'createElement').mockReturnValueOnce(canvas as unknown as HTMLCanvasElement);
  return { canvas, context };
}

const bitmap = { close: vi.fn() };

beforeEach(() => {
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('cropPhoto', () => {
  it('saves a poster as a 960 × 1200 JPEG, the 4:5 of its spot on the wall', async () => {
    const { canvas, context } = fakeCanvas(new Blob(['jpg'], { type: 'image/jpeg' }));

    const cropped = await cropPhoto(PHOTO, AREA, 'poster');

    expect(CROP_SHAPES.poster.width / CROP_SHAPES.poster.height).toBe(4 / 5);
    expect([canvas.width, canvas.height]).toEqual([960, 1200]);
    expect(context.drawImage).toHaveBeenCalledWith(bitmap, 10, 20, 400, 500, 0, 0, 960, 1200);
    expect(cropped.file.name).toBe('hack night.jpg');
    expect(cropped.file.type).toBe('image/jpeg');
    expect(cropped.extension).toBe('jpg');
    expect(bitmap.close).toHaveBeenCalled();
  });

  it('saves a team photo as a 600 × 600 square', async () => {
    const { canvas, context } = fakeCanvas(new Blob(['jpg'], { type: 'image/jpeg' }));

    await cropPhoto(PHOTO, AREA, 'square');

    expect([canvas.width, canvas.height]).toEqual([600, 600]);
    expect(context.drawImage).toHaveBeenCalledWith(bitmap, 10, 20, 400, 500, 0, 0, 600, 600);
  });

  it("fails when the browser can't make the cropped picture", async () => {
    fakeCanvas(null);

    await expect(cropPhoto(PHOTO, AREA, 'poster')).rejects.toThrow('could not be made');
  });
});
