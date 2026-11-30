import { DEFAULT_PALETTE, paletteColour, textOn } from '../../../src/lib/ui/event-palette';

describe('text on an event colour', () => {
  it.each([
    ['#ffffff', 'dark'],
    ['#ff9770', 'dark'],
    ['#ffd670', 'dark'],
    ['#0b5cff', 'light'],
    ['#00832d', 'light'],
    ['#000000', 'light'],
  ] as const)('is %s on %s', (hex, text) => {
    expect(textOn(hex)).toBe(text);
  });
});

describe('an event colour', () => {
  it('is the one picked, with text that reads on it', () => {
    expect(paletteColour('#0b5cff', DEFAULT_PALETTE.primary)).toEqual({ colour: '#0b5cff', text: 'light' });
  });

  it('is the LCS yellow and pink when none is picked', () => {
    expect(paletteColour(null, DEFAULT_PALETTE.primary)).toEqual({ colour: 'var(--yellow)', text: 'dark' });
    expect(paletteColour(null, DEFAULT_PALETTE.secondary)).toEqual({ colour: 'var(--pink)', text: 'dark' });
  });
});
