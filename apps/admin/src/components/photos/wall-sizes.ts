/**
 * How big the photo wall shows its photos: more photos at a glance, or bigger ones to tell them apart. Each size is
 * a row height from the tokens; a new size is one more entry here and one token.
 */

export const WALL_SIZES = ['small', 'medium', 'large'] as const;
export type WallSize = (typeof WALL_SIZES)[number];

export const WALL_SIZE_LABELS: Readonly<Record<WallSize, string>> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

/** The row height token for each size. */
export const WALL_ROW_HEIGHTS: Readonly<Record<WallSize, string>> = {
  small: 'var(--photo-row-small)',
  medium: 'var(--photo-row-medium)',
  large: 'var(--photo-row-large)',
};
