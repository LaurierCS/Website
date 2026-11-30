/**
 * An event's two colours as its page shows them: the colours an exec picked, or the LCS default when they left
 * them empty. The default is two LCS accents, so a change of brand colour reaches it through the tokens.
 */
import type { Accent } from './accents';

/** The colours of an event that has none of its own: LCS yellow, with pink beside it. */
export const DEFAULT_PALETTE: Readonly<{ primary: Accent; secondary: Accent }> = { primary: 'yellow', secondary: 'pink' };

/** What each default colour is called, for the form's hints. */
export const ACCENT_NAMES: Readonly<Record<Accent, string>> = { pink: 'pink', yellow: 'yellow', blue: 'blue', sky: 'light blue', orange: 'orange' };

const ACCENT_COLOUR: Readonly<Record<Accent, string>> = {
  pink: 'var(--pink)',
  yellow: 'var(--yellow)',
  blue: 'var(--blue)',
  sky: 'var(--light-blue)',
  orange: 'var(--orange)',
};

/** Which text reads on an accent: white on the LCS blue, dark on the four light ones. */
const ACCENT_INK: Readonly<Record<Accent, TextOnColour>> = { pink: 'dark', yellow: 'dark', blue: 'light', sky: 'dark', orange: 'dark' };

export type TextOnColour = 'dark' | 'light';

/** One of an event's colours, ready for a `style`: the colour itself and which text reads on it. */
export type PaletteColour = Readonly<{ colour: string; text: TextOnColour }>;

/** The colour to show for a picked `#rrggbb`, or for the default accent when none is picked. */
export function paletteColour(picked: string | null, fallback: Accent): PaletteColour {
  return picked === null ? { colour: ACCENT_COLOUR[fallback], text: ACCENT_INK[fallback] } : { colour: picked, text: textOn(picked) };
}

/**
 * Dark or white text on a `#rrggbb` colour, whichever has more contrast (WCAG relative luminance). Dark text
 * wins from a luminance of about 0.18 up, which is where the two contrasts are equal.
 */
export function textOn(hex: string): TextOnColour {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const [red = 0, green = 0, blue = 0] = channels.map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? 'dark' : 'light';
}
