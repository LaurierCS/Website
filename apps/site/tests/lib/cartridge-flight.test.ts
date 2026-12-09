import { describe, expect, it } from 'vitest';
import { copyFlight, raisedBy, slotSlide } from '../../src/lib/cartridge-flight';

const STACK = { left: 300, top: 200, width: 40, height: 50 };
const SLOT = { left: 100, top: 100, width: 80, height: 100 };
// The handheld's front starts 40px down the slot, so 60px of the cartridge sits inside it.
const MOUTH = 140;

describe('raisedBy', () => {
  it('is how much of the cartridge sits inside the handheld, and never less than nothing', () => {
    expect(raisedBy(SLOT, MOUTH)).toBe(60);
    expect(raisedBy(SLOT, 400)).toBe(0);
  });
});

describe('copyFlight', () => {
  const frames = copyFlight(STACK, SLOT, 60);

  it('starts on the picked cartridge in the stack, at its size', () => {
    // Middles: the stack's at (320, 225), the slot's at (140, 150).
    expect(frames[0]).toMatchObject({ offset: 0, translate: '180px 75px', scale: '0.5' });
  });

  it('grows and tilts on the way over, arcing above where it stops', () => {
    expect(frames[1]).toMatchObject({ offset: 0.5, translate: '90px -100px', scale: '1.15', rotate: '-12deg' });
  });

  it('stops upright just above the slot, standing on the front', () => {
    expect(frames.at(-1)).toMatchObject({ offset: 1, translate: '0px -60px', scale: '1', rotate: '0deg' });
  });
});

describe('slotSlide', () => {
  const frames = slotSlide(60, { fly: 1000, insert: 1000 });

  it('stays hidden, raised where the copy stops, until the flight is over', () => {
    expect(frames.slice(0, 2)).toEqual([
      { offset: 0, translate: '0px -60px', opacity: 0 },
      { offset: 0.5, translate: '0px -60px', opacity: 0 },
    ]);
    expect(frames[2]).toMatchObject({ offset: 0.5, translate: '0px -60px', opacity: 1 });
  });

  it('slides in slowly, then clicks past home and back', () => {
    expect(frames.slice(3).map((frame) => frame.translate)).toEqual(['0px -6px', '0px 3px', '0px 0px']);
    expect(frames.at(-1)?.offset).toBe(1);
  });
});
