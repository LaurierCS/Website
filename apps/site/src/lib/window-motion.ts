/**
 * The moves a desktop window makes, worked out as plain numbers: growing out of the icon that opened it, shrinking
 * into its spot in the dock, and sliding from where it was to a new spot. Each is a transform from one box on the
 * page onto another, with the window's top left corner as the point it grows from.
 */
import type { Box } from './desktop-layout';

/** A transform that lays a window drawn at `from` over `to`: where to move it, and how much to stretch it. */
export type Flight = Readonly<{ translate: string; scale: string }>;

/** No move at all: the window where it is drawn. */
export const STAY: Flight = { translate: '0px 0px', scale: '1 1' };

const round = (value: number) => Math.round(value * 1000) / 1000;

/** The transform that takes a window drawn at `from` to sit over `to`. A box with no size stays where it is. */
export function flight(from: Box, to: Box): Flight {
  if (from.width === 0 || from.height === 0) return STAY;
  return {
    translate: `${round(to.left - from.left)}px ${round(to.top - from.top)}px`,
    scale: `${round(to.width / from.width)} ${round(to.height / from.height)}`,
  };
}
