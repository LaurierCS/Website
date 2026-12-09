// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { WINDOW_EVENT, type WindowChange } from '../../src/lib/desktop-windows';
import { wireFolder } from '../../src/lib/folder-widget';

// A folder like the Recycle Bin: two files, and an Empty button that refuses.
beforeEach(() => {
  document.body.innerHTML = `
    <dialog data-window="bin" open>
      <div id="folder" data-refusal-text="Can't. Too sentimental.">
        <span data-refusal hidden><span data-refusal-line></span></span>
        <button type="button" data-empty>Empty</button>
        <button type="button" data-file="0" data-open-window="photos">carine.png</button>
        <button type="button" data-file="1" data-open-window="photos">chips.png</button>
      </div>
    </dialog>`;
  wireFolder(element('#folder'));
});

function element<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`No ${selector} in the folder.`);
  return found;
}

const change = (detail: WindowChange) =>
  element('dialog').dispatchEvent(new CustomEvent(WINDOW_EVENT, { detail }));

describe('a folder window', () => {
  it('refuses to empty, saying why, and keeps every file', () => {
    expect(element('[data-refusal]').hidden).toBe(true);
    element('[data-empty]').click();
    expect(element('[data-refusal]').hidden).toBe(false);
    expect(element('[data-refusal-line]').textContent).toBe("Can't. Too sentimental.");
    expect(document.querySelectorAll('[data-file]')).toHaveLength(2);
  });

  it('keeps the refusal while minimized or behind a file, and forgets it once closed', () => {
    element('[data-empty]').click();
    change({ shown: false, running: true });
    expect(element('[data-refusal]').hidden).toBe(false);
    change({ shown: false, running: false });
    expect(element('[data-refusal]').hidden).toBe(true);
    expect(element('[data-refusal-line]').textContent).toBe('');
  });

  it('needs its window around it', () => {
    const loose = document.createElement('div');
    expect(() => wireFolder(loose)).toThrow(/dialog/);
  });
});
