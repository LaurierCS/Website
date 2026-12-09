/**
 * Photos or Slides in the browser (`components/desktop/ViewerWindow.astro`). A folder's file opening in it
 * (`VIEW_EVENT`, from the window stage) shows that file's first page, titles the window with its name and says
 * which folder it came from; the arrows (or the left and right keys) step through a deck's slides or the folder's
 * pictures, in the folder's colour. A joke made with AI gets its banner, and slides their credit. What it shows is
 * `lib/viewer-view.ts`; this puts it on the page.
 */
import { FOLDER_WINDOWS, type FolderWindow, readViewStart, VIEW_EVENT } from './desktop-windows';
import { oneOf, requiredData, requiredElement } from './dom';
import { canStep, type FolderPages, openFile, step, type Viewing, viewerPlace } from './viewer-view';

const STEP_KEYS: Readonly<Record<string, 1 | -1>> = { ArrowRight: 1, ArrowLeft: -1 };

/** What the viewer says about a file it can show (`data-viewer-file`): its folder's name and colour come with it. */
type FileFacts = Readonly<{
  folder: FolderWindow;
  file: number;
  name: string;
  folderLabel: string;
  accent: string;
  credit: string;
  aiJoke: boolean;
}>;

/** Wires up the viewer inside `root`, which sits in its window's <dialog>. */
export function wireViewer(root: HTMLElement): void {
  const dialog = root.closest('dialog');
  if (!dialog) throw new Error('Expected the viewer to sit in its window, but it has no <dialog> around it.');
  const title = requiredElement<HTMLElement>(dialog, '[data-window-title]');
  const windowName = title.textContent ?? '';
  const banner = requiredElement<HTMLElement>(root, '[data-ai-banner]');
  const place = requiredElement<HTMLElement>(root, '[data-place]');
  const credit = requiredElement<HTMLElement>(root, '[data-credit-line]');
  const from = requiredElement<HTMLElement>(root, '[data-from]');
  const arrows = [...root.querySelectorAll<HTMLButtonElement>('[data-step]')].map((button) => {
    const by: 1 | -1 = requiredData(button, 'step') === '1' ? 1 : -1;
    return { button, by };
  });
  const files: readonly FileFacts[] = [...root.querySelectorAll<HTMLElement>('[data-viewer-file]')].map((each) => ({
    folder: oneOf(FOLDER_WINDOWS, requiredData(each, 'folder')),
    file: Number(requiredData(each, 'file')),
    name: requiredData(each, 'name'),
    folderLabel: requiredData(each, 'folderLabel'),
    accent: requiredData(each, 'accent'),
    credit: each.dataset.credit ?? '',
    aiJoke: each.hasAttribute('data-ai-joke'),
  }));
  const shots = [...root.querySelectorAll<HTMLElement>('[data-shot]')].map((element) => ({
    element,
    folder: oneOf(FOLDER_WINDOWS, requiredData(element, 'folder')),
    file: Number(requiredData(element, 'file')),
    page: Number(requiredData(element, 'page')),
  }));

  /**
   * A folder's files by their page count, at their place in the folder. Files this viewer doesn't show count as
   * none (Photos has no decks, Slides no pictures), so stepping passes over them.
   */
  function pagesOf(folder: FolderWindow): FolderPages {
    const mine = shots.filter((shot) => shot.folder === folder);
    const length = Math.max(-1, ...mine.map((shot) => shot.file)) + 1;
    return Array.from({ length }, (_, file) => mine.filter((shot) => shot.file === file).length);
  }

  let folder: FolderWindow | null = null;
  let viewing: Viewing | null = null;

  /** "Slide 3 of 12" or "3 of 8". */
  function placeLine(open: Viewing, pages: FolderPages): string {
    const where = viewerPlace(open, pages);
    const count = [where.at, requiredData(root, 'of'), where.of];
    return (where.kind === 'slide' ? [requiredData(root, 'slide'), ...count] : count).join(' ');
  }

  function render() {
    const open = viewing;
    const facts = files.find((each) => each.folder === folder && each.file === open?.file);
    for (const shot of shots) {
      shot.element.hidden = !(open && shot.folder === folder && shot.file === open.file && shot.page === open.page);
    }
    banner.hidden = !facts?.aiJoke;
    credit.textContent = facts?.credit ?? '';
    title.textContent = facts?.name ?? windowName;
    from.textContent = facts?.folderLabel ?? '';
    const pages = folder ? pagesOf(folder) : [];
    place.textContent = open ? placeLine(open, pages) : '';
    for (const { button, by } of arrows) {
      button.disabled = !open || !canStep(open, pages, by);
      if (facts) button.dataset.accent = facts.accent;
    }
  }

  function move(by: 1 | -1) {
    if (!viewing || !folder) return;
    viewing = step(viewing, pagesOf(folder), by);
    render();
    // An arrow that just reached the end turns off; focus goes to the other so the keyboard isn't dropped.
    const pressed = arrows.find((arrow) => arrow.button === document.activeElement);
    if (pressed?.button.disabled) arrows.find((arrow) => arrow.by !== by)?.button.focus();
  }

  dialog.addEventListener(VIEW_EVENT, (event) => {
    const start = readViewStart(event);
    if (!start) return;
    const opened = openFile(pagesOf(start.folder), start.file);
    if (!opened) return;
    folder = start.folder;
    viewing = opened;
    render();
  });
  for (const { button, by } of arrows) button.addEventListener('click', () => move(by));
  root.addEventListener('keydown', (event) => {
    const by = STEP_KEYS[event.key];
    if (by === undefined) return;
    event.preventDefault();
    move(by);
  });

  render();
}
