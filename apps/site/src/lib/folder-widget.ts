/**
 * A folder window in the browser (`components/desktop/FolderWindow.astro`). Its files open in Photos or Slides
 * through the window stage (each tile is a `data-open-window` button); what's left here is the Recycle Bin's Empty
 * button, which never empties it and only says why not, until the window closes.
 */
import { readWindowChange, WINDOW_EVENT } from './desktop-windows';
import { requiredData, requiredElement } from './dom';

/** Wires up the folder inside `root`, which sits in its window's <dialog>. */
export function wireFolder(root: HTMLElement): void {
  const dialog = root.closest('dialog');
  if (!dialog) throw new Error('Expected the folder to sit in its window, but it has no <dialog> around it.');
  const empty = root.querySelector<HTMLButtonElement>('[data-empty]');
  const refusal = root.querySelector<HTMLElement>('[data-refusal]');
  if (!empty || !refusal) return;
  const line = requiredElement<HTMLElement>(refusal, '[data-refusal-line]');

  const refuse = (refused: boolean) => {
    refusal.hidden = !refused;
    line.textContent = refused ? requiredData(root, 'refusalText') : '';
  };

  empty.addEventListener('click', () => refuse(true));
  // Closed, it starts fresh next time; minimized, it stays as it was.
  dialog.addEventListener(WINDOW_EVENT, (event) => {
    if (readWindowChange(event)?.running === false) refuse(false);
  });
}
