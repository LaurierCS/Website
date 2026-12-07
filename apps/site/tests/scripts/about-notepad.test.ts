// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

beforeAll(async () => {
  // jsdom has no modal dialogs: these stand in for the browser's, opening and closing with a `close` event.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  await import('../../src/scripts/about-notepad');
});

beforeEach(() => {
  document.body.innerHTML = `
    <about-notepad>
      <button type="button" data-notepad-open>about.txt</button>
      <dialog>
        <button type="button" data-notepad-close>Close</button>
        <p id="text">Laurier Computing Society</p>
        <a id="team" href="/#team">open team/</a>
      </dialog>
    </about-notepad>`;
});

const element = <T extends HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`The test page has no ${selector}.`);
  return found;
};

/** Opens the window from about.txt, and gives back the dialog and about.txt. */
function openNotepad(): Readonly<{ dialog: HTMLDialogElement; file: HTMLButtonElement }> {
  const file = element<HTMLButtonElement>('[data-notepad-open]');
  file.click();
  return { dialog: element<HTMLDialogElement>('dialog'), file };
}

describe('about.txt in Notepad', () => {
  it('opens from about.txt, which stays selected while its window is open', () => {
    const { dialog, file } = openNotepad();
    expect(dialog.open).toBe(true);
    expect(file.hasAttribute('data-open')).toBe(true);
  });

  it('closes from its close button, and about.txt is no longer selected', () => {
    const { dialog, file } = openNotepad();
    element<HTMLButtonElement>('[data-notepad-close]').click();
    expect(dialog.open).toBe(false);
    expect(file.hasAttribute('data-open')).toBe(false);
  });

  it('closes on a tap beside the window, and when its link to the team is followed', () => {
    const { dialog } = openNotepad();
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dialog.open).toBe(false);

    openNotepad();
    element<HTMLAnchorElement>('#team').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dialog.open).toBe(false);
  });

  it('stays open when its text is clicked', () => {
    const { dialog } = openNotepad();
    element('#text').click();
    expect(dialog.open).toBe(true);
  });
});
