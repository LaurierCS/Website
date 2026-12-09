// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { measureDeskBelow } from '../../src/lib/desk-below';

function boxed(bottom: number): HTMLElement {
  const element = document.createElement('div');
  element.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: bottom });
  return element;
}

describe('measureDeskBelow', () => {
  it('keeps how far under the desktop the hero ends', () => {
    const hero = boxed(900);
    measureDeskBelow(hero, boxed(760));
    expect(hero.style.getPropertyValue('--desk-below')).toBe('140px');
  });

  it('never goes below nothing when the desktop runs past the hero', () => {
    const hero = boxed(700);
    measureDeskBelow(hero, boxed(760));
    expect(hero.style.getPropertyValue('--desk-below')).toBe('0px');
  });
});
