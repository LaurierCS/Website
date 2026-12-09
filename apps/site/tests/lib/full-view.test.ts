// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { distanceToFullView, isInFullView, isThere } from '../../src/lib/full-view';

/** The screen is 1000px tall and the header ends 80px down, leaving 920px under it. */
const SCREEN_PX = 1000;
const HEADER_PX = 80;

/**
 * A section `top` pixels down the screen, 900px tall with `hanging` pixels of something hanging out of its bottom
 * (like the couch), and `padding` pixels of empty space at its top.
 */
function section(top: number, hanging = 20, padding = 0): HTMLElement {
  document.body.innerHTML = '<header></header><section></section>';
  const header = document.querySelector('header');
  const found = document.querySelector('section');
  if (!header || !found) throw new Error('The page fixture is missing.');
  header.getBoundingClientRect = () => DOMRect.fromRect({ y: 0, height: HEADER_PX });
  found.getBoundingClientRect = () => DOMRect.fromRect({ y: top, height: 900 });
  Object.defineProperty(found, 'scrollHeight', { value: 900 + hanging });
  found.style.paddingTop = `${padding}px`;
  return found;
}

beforeEach(() => {
  Object.defineProperty(window, 'innerHeight', { value: SCREEN_PX, configurable: true });
});

describe('distanceToFullView', () => {
  it('is how far down to go for the bottom, with what hangs out of it, to meet the bottom of the screen', () => {
    // 300 + 920 = 1220: 220px below the screen.
    expect(distanceToFullView(section(300))).toBe(220);
  });

  it('is back up when the page has gone past, with what was in the section under the header', () => {
    expect(distanceToFullView(section(20))).toBe(-60);
  });

  it('lets the empty space at the top go under the header, but not what is in the section', () => {
    // 1000px in all doesn't fit under the header, but 96px of it is empty space.
    expect(distanceToFullView(section(300, 100, 96))).toBe(300 + 1000 - SCREEN_PX);
    // 1200px with only 96px of space: the top of what's in it stops just under the header.
    expect(distanceToFullView(section(300, 300, 96))).toBe(300 + 96 - HEADER_PX);
  });
});

describe('isInFullView', () => {
  it('is in full view with all of it on screen, and still at the very bottom of the page past that', () => {
    expect(isInFullView(section(SCREEN_PX - 920))).toBe(true);
    expect(isInFullView(section(SCREEN_PX - 930))).toBe(true);
  });

  it('is not with the bottom still below the screen, or with it off screen altogether', () => {
    expect(isInFullView(section(300))).toBe(false);
    expect(isInFullView(section(-2000))).toBe(false);
  });
});

describe('isThere', () => {
  it('counts a couple of pixels either way as there, and no more', () => {
    expect(isThere(2)).toBe(true);
    expect(isThere(-2)).toBe(true);
    expect(isThere(3)).toBe(false);
  });
});
