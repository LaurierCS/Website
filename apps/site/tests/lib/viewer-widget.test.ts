// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { VIEW_EVENT, type ViewStart } from '../../src/lib/desktop-windows';
import { wireViewer } from '../../src/lib/viewer-widget';

// A viewer holding drafts' two-slide deck (file 0) and its pictures (files 1 and 3, a deck-less gap at 2), and one
// picture from the Recycle Bin, a joke made with AI.
beforeEach(() => {
  document.body.innerHTML = `
    <dialog data-window="photos" open>
      <h2 data-window-title>Photos</h2>
      <div id="viewer" data-slide="Slide" data-of="of">
        <span data-viewer-file data-folder="drafts" data-file="0" data-name="naomi.pptx"
          data-folder-label="from drafts" data-accent="orange" data-credit="by Naomi"></span>
        <span data-viewer-file data-folder="drafts" data-file="1" data-name="notes_40.png"
          data-folder-label="from drafts" data-accent="orange"></span>
        <span data-viewer-file data-folder="drafts" data-file="3" data-name="coco.png"
          data-folder-label="from drafts" data-accent="orange"></span>
        <span data-viewer-file data-folder="bin" data-file="0" data-name="ai_good_luck.png"
          data-folder-label="from Recycle Bin" data-accent="pink" data-ai-joke></span>
        <p data-ai-banner hidden>Made with AI as a joke.</p>
        <img data-shot data-folder="drafts" data-file="0" data-page="0" hidden alt="slide 1" />
        <img data-shot data-folder="drafts" data-file="0" data-page="1" hidden alt="slide 2" />
        <img data-shot data-folder="drafts" data-file="1" data-page="0" hidden alt="logo ideas" />
        <img data-shot data-folder="drafts" data-file="3" data-page="0" hidden alt="coco sketch" />
        <img data-shot data-folder="bin" data-file="0" data-page="0" hidden alt="good luck poster" />
        <p data-from></p>
        <button type="button" data-step="-1">Previous</button>
        <p data-place></p>
        <button type="button" data-step="1">Next</button>
        <p data-credit-line></p>
      </div>
    </dialog>`;
  wireViewer(element('#viewer'));
});

function element<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`No ${selector} in the viewer.`);
  return found;
}

const open = (detail: ViewStart) => element('dialog').dispatchEvent(new CustomEvent(VIEW_EVENT, { detail }));
const shown = () => [...document.querySelectorAll<HTMLImageElement>('[data-shot]')].filter((shot) => !shot.hidden);
const arrow = (by: 1 | -1) => element<HTMLButtonElement>(`[data-step="${by}"]`);
const text = (selector: string) => element(selector).textContent;

describe('Photos and Slides', () => {
  it('shows nothing until a file is opened in it', () => {
    expect(shown()).toEqual([]);
    expect(text('[data-window-title]')).toBe('Photos');
    expect(arrow(1).disabled).toBe(true);
  });

  it("opens a deck at its first slide, titled with the file, with its maker's credit and its folder", () => {
    open({ folder: 'drafts', file: 0 });
    expect(shown().map((shot) => shot.alt)).toEqual(['slide 1']);
    expect(text('[data-window-title]')).toBe('naomi.pptx');
    expect(text('[data-place]')).toBe('Slide 1 of 2');
    expect(text('[data-credit-line]')).toBe('by Naomi');
    expect(text('[data-from]')).toBe('from drafts');
    expect(element('[data-ai-banner]').hidden).toBe(true);
    expect(arrow(1).dataset.accent).toBe('orange');
  });

  it('steps through the slides, turning off the arrow at either end', () => {
    open({ folder: 'drafts', file: 0 });
    expect(arrow(-1).disabled).toBe(true);
    arrow(1).click();
    expect(shown().map((shot) => shot.alt)).toEqual(['slide 2']);
    expect(text('[data-place]')).toBe('Slide 2 of 2');
    expect(arrow(1).disabled).toBe(true);
    expect(arrow(-1).disabled).toBe(false);
  });

  it('moves focus to the other arrow when the one pressed reaches the end', () => {
    open({ folder: 'drafts', file: 1 });
    arrow(1).focus();
    arrow(1).click();
    expect(arrow(1).disabled).toBe(true);
    expect(document.activeElement).toBe(arrow(-1));
  });

  it("steps through the folder's pictures with the arrow keys, passing over what it doesn't hold", () => {
    open({ folder: 'drafts', file: 1 });
    expect(text('[data-place]')).toBe('1 of 2');
    element('#viewer').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(shown().map((shot) => shot.alt)).toEqual(['coco sketch']);
    expect(text('[data-window-title]')).toBe('coco.png');
    expect(text('[data-place]')).toBe('2 of 2');
  });

  it("keeps to the folder the file came from, in that folder's colour, and says when it's an AI joke", () => {
    open({ folder: 'bin', file: 0 });
    expect(shown().map((shot) => shot.alt)).toEqual(['good luck poster']);
    expect(text('[data-place]')).toBe('1 of 1');
    expect(text('[data-from]')).toBe('from Recycle Bin');
    expect(element('[data-ai-banner]').hidden).toBe(false);
    expect(text('[data-credit-line]')).toBe('');
    expect(arrow(-1).dataset.accent).toBe('pink');
  });

  it("leaves what it shows for a file it doesn't hold", () => {
    open({ folder: 'drafts', file: 1 });
    open({ folder: 'drafts', file: 2 });
    expect(shown().map((shot) => shot.alt)).toEqual(['logo ideas']);
  });

  it('needs its window around it', () => {
    const loose = document.createElement('div');
    expect(() => wireViewer(loose)).toThrow(/dialog/);
  });
});
