/**
 * A slide card as a PNG: copied straight to the clipboard to paste into Slides, or saved as a file. The image is
 * drawn from the card on the page, without its dark background, so it sits on whatever colour the slide has. Our
 * slides are dark, which the card's light text is made for.
 */
import { toBlob } from 'html-to-image';
import { downloadBlob } from '../ui/download';

// Twice the card's design width, so it stays sharp on a large projector.
const IMAGE_WIDTH_PX = 1920;

// Only the drawn copy loses the background; the card on the tab keeps it, as a preview on a dark slide.
const TRANSPARENT = { backgroundColor: 'transparent' } as const;

/** The card as a PNG with a transparent background, `IMAGE_WIDTH_PX` wide whatever size it is shown at. */
async function cardPng(card: HTMLElement): Promise<Blob> {
  const shownWidth = card.offsetWidth || IMAGE_WIDTH_PX;
  const blob = await toBlob(card, { pixelRatio: IMAGE_WIDTH_PX / shownWidth, style: TRANSPARENT });
  if (!blob) throw new Error('The card could not be drawn as an image.');
  return blob;
}

/** Copies the card to the clipboard as an image. */
export async function copyCardImage(card: HTMLElement): Promise<void> {
  // Safari only lets a click write to the clipboard if the write starts straight away, so the clipboard is handed
  // the image still being drawn rather than waiting for it first.
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': cardPng(card) })]);
}

/** Saves the card as a PNG named `name`. */
export async function downloadCardImage(card: HTMLElement, name: string): Promise<void> {
  downloadBlob(await cardPng(card), name);
}
