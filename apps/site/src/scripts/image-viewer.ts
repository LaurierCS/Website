/**
 * Opening a picture big in the page's `ImageViewer`: the poster rows and the event photos both use it. It closes
 * with its Close button, Escape, or a click on the dimmed page around it.
 */
import { requiredElement } from '../lib/dom';

/** What to show: the picture, its description for screen readers, and the caption under it. */
export type ViewedImage = Readonly<{ src: string; alt: string; caption: string }>;

/**
 * Wires up the `ImageViewer` inside `root` and returns how to open it. Each open waits for its picture to be ready,
 * so the last one shown never flashes up first; a picture that fails to load still opens, with its caption.
 */
export function imageViewer(root: ParentNode): Readonly<{ dialog: HTMLDialogElement; show: (image: ViewedImage) => Promise<void> }> {
  const dialog = requiredElement<HTMLDialogElement>(root, '[data-image-viewer]');
  const picture = requiredElement<HTMLImageElement>(dialog, '[data-viewer-image]');
  const caption = requiredElement<HTMLElement>(dialog, '[data-viewer-title]');

  requiredElement(dialog, '[data-viewer-close]').addEventListener('click', () => dialog.close());
  // A click on the dimmed page around the picture lands on the dialog itself.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  return {
    dialog,
    async show({ src, alt, caption: text }) {
      picture.src = src;
      picture.alt = alt;
      caption.textContent = text;
      await picture.decode().catch(() => undefined);
      // Another picture was opened while this one loaded: that one shows instead.
      if (picture.getAttribute('src') !== src) return;
      dialog.showModal();
    },
  };
}
