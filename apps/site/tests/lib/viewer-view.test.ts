import { describe, expect, it } from 'vitest';
import { canStep, type FolderPages, openFile, step, type Viewing, viewerPlace } from '../../src/lib/viewer-view';

// Like drafts: a deck of 3 slides first, then two pictures, then another deck, then one more picture.
const PAGES: FolderPages = [3, 1, 1, 2, 1];

const at = (file: number, page = 0): Viewing => ({ file, page });

describe('a file open in Photos or Slides', () => {
  it('opens a file at its first page', () => {
    expect(openFile(PAGES, 0)).toEqual({ file: 0, page: 0 });
    expect(openFile(PAGES, 4)).toEqual({ file: 4, page: 0 });
  });

  it("opens nothing for a file the folder doesn't have", () => {
    expect(openFile(PAGES, 9)).toBeNull();
    expect(openFile(PAGES, -1)).toBeNull();
  });

  it('steps through the slides of the open deck, and stops at either end', () => {
    expect(step(at(0), PAGES, 1)).toEqual({ file: 0, page: 1 });
    expect(step(at(0, 2), PAGES, -1)).toEqual({ file: 0, page: 1 });
    const last = at(0, 2);
    expect(step(last, PAGES, 1)).toBe(last);
    const first = at(0);
    expect(step(first, PAGES, -1)).toBe(first);
  });

  it("steps through the folder's pictures, passing over the decks", () => {
    expect(step(at(2), PAGES, 1)).toEqual({ file: 4, page: 0 });
    expect(step(at(4), PAGES, -1)).toEqual({ file: 2, page: 0 });
    expect(step(at(1), PAGES, -1)).toEqual(at(1));
    expect(step(at(4), PAGES, 1)).toEqual(at(4));
  });

  it('turns off the arrow that has nowhere to go', () => {
    expect(canStep(at(0), PAGES, -1)).toBe(false);
    expect(canStep(at(0), PAGES, 1)).toBe(true);
    expect(canStep(at(4), PAGES, 1)).toBe(false);
    expect(canStep(at(4), PAGES, -1)).toBe(true);
  });

  it('counts slides within their deck and pictures among the pictures', () => {
    expect(viewerPlace(at(3, 1), PAGES)).toEqual({ kind: 'slide', at: 2, of: 2 });
    expect(viewerPlace(at(2), PAGES)).toEqual({ kind: 'picture', at: 2, of: 3 });
  });
});
