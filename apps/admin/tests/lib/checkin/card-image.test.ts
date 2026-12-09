import { toBlob } from 'html-to-image';
import { copyCardImage, downloadCardImage } from '../../../src/lib/checkin/card-image';
import { downloadBlob } from '../../../src/lib/ui/download';

vi.mock('html-to-image');
vi.mock('../../../src/lib/ui/download');

const PNG = new Blob(['png'], { type: 'image/png' });

// jsdom has no ClipboardItem; this one keeps what it was given, to check what would be copied.
class FakeClipboardItem {
  readonly items: Record<string, Promise<Blob>>;

  constructor(items: Record<string, Promise<Blob>>) {
    this.items = items;
  }
}

/** A card shown `width` pixels wide; jsdom lays nothing out, so the width is set by hand. */
function card(width: number): HTMLElement {
  const element = document.createElement('div');
  Object.defineProperty(element, 'offsetWidth', { value: width });
  return element;
}

describe('downloadCardImage', () => {
  it('saves the card 1920 pixels wide, whatever size it is shown at, without its background', async () => {
    vi.mocked(toBlob).mockResolvedValue(PNG);
    const shown = card(480);

    await downloadCardImage(shown, 'checkin-game-night.png');

    expect(toBlob).toHaveBeenCalledWith(shown, { pixelRatio: 4, style: { backgroundColor: 'transparent' } });
    expect(downloadBlob).toHaveBeenCalledWith(PNG, 'checkin-game-night.png');
  });

  it('fails without saving anything when the card cannot be drawn', async () => {
    vi.mocked(toBlob).mockResolvedValue(null);

    await expect(downloadCardImage(card(480), 'checkin.png')).rejects.toThrow();
    expect(downloadBlob).not.toHaveBeenCalled();
  });
});

describe('copyCardImage', () => {
  const write = vi.fn<(items: ClipboardItem[]) => Promise<void>>();

  beforeEach(() => {
    vi.stubGlobal('ClipboardItem', FakeClipboardItem);
    Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('copies the card as a PNG without its background', async () => {
    vi.mocked(toBlob).mockResolvedValue(PNG);
    write.mockResolvedValue();
    const shown = card(960);

    await copyCardImage(shown);

    expect(toBlob).toHaveBeenCalledWith(shown, { pixelRatio: 2, style: { backgroundColor: 'transparent' } });
    const [item] = write.mock.calls[0]?.[0] ?? [];
    expect(item).toBeInstanceOf(FakeClipboardItem);
    if (item instanceof FakeClipboardItem) await expect(item.items['image/png']).resolves.toBe(PNG);
  });

  it('fails when the browser refuses the clipboard', async () => {
    vi.mocked(toBlob).mockResolvedValue(PNG);
    write.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));

    await expect(copyCardImage(card(960))).rejects.toThrow('Denied');
  });
});
