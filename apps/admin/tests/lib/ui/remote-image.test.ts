import { imageFromUrl } from '../../../src/lib/ui/remote-image';

const URL = 'https://lcs.supabase.co/storage/v1/object/public/company-logos/logo-google.png';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('imageFromUrl', () => {
  it('downloads a saved picture as a checked image', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('png', { headers: { 'content-type': 'image/png' } }));

    const image = await imageFromUrl(URL, 'logo.png');

    expect(fetch).toHaveBeenCalledWith(URL);
    expect(image.extension).toBe('png');
    expect(image.file.name).toBe('logo.png');
  });

  it('fails when the download fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('gone', { status: 404 }));

    await expect(imageFromUrl(URL, 'logo.png')).rejects.toThrow("The picture couldn't be downloaded (404).");
  });

  it("fails when what comes back isn't a picture the admin accepts", async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } }));

    await expect(imageFromUrl(URL, 'logo.svg')).rejects.toThrow("That file isn't a picture we can use.");
  });
});
