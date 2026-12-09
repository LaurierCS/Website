/**
 * Where everyone sits on the couch beside the team credits, as percentages of the couch picture as it shows on
 * the page: the middle of each mascot (or the popcorn) from the left, how far up its bottom edge is, and how wide
 * it is. A mascot moving seats is changing its numbers here.
 */
import type { MascotName } from '../../assets/brand';

export type Spot = Readonly<{ left: number; bottom: number; width: number }>;

/**
 * The mascots, one per seat cushion, listed back to front: each is drawn over the one before it, so Doug on the
 * front cushion overlaps Coco, and Coco overlaps Krill at the back, the way the couch's angle needs.
 */
export const COUCH_SEATS: readonly (Spot & Readonly<{ mascot: MascotName }>)[] = [
  { mascot: 'krill', left: 35.6, bottom: 58.1, width: 22.5 },
  { mascot: 'coco', left: 51.4, bottom: 46.5, width: 29.8 },
  { mascot: 'doug', left: 71, bottom: 31.9, width: 31.5 },
];

/** The popcorn, on the front arm, next to Doug. */
export const POPCORN_SPOT: Spot = { left: 80, bottom: 40, width: 10 };
