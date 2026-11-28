/**
 * Each place a company's logo shows on the site, and how it's framed for it: the field's name, the frame's shape
 * and the size it's saved at. A new place is one more entry here, one more column on `companies`, and its preview.
 */
import type { LogoPlace } from '../../types/company';

export type LogoFrame = Readonly<{
  /** The field's name in the company sheet. */
  label: string;
  /** Where on the site, for the framing dialog's title. */
  where: string;
  /** Width over height of the box it fills. */
  aspect: number;
  /** The frame's shape: round for a circle, rect for anything else. */
  shape: 'round' | 'rect';
  /** The size it's saved at, in pixels: sharp in its box without a heavy download. */
  size: Readonly<{ width: number; height: number }>;
}>;

export const LOGO_FRAMES: Readonly<Record<LogoPlace, LogoFrame>> = {
  // A speaker's face is a circle, and the logo fills it.
  face: {
    label: "Logo in a speaker's face",
    where: "a speaker's face",
    aspect: 1,
    shape: 'round',
    size: { width: 400, height: 400 },
  },
  // The white pill on the back of a speaker's card is about three times as wide as it is tall.
  card: {
    label: 'Logo on the back of their card',
    where: 'the back of a card',
    aspect: 3,
    shape: 'rect',
    size: { width: 900, height: 300 },
  },
};
