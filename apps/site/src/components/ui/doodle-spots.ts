/**
 * Where the doodles sit in each section's edges, as data: which doodle, where (measured from the section's edges,
 * across the whole screen width), how big, and how it moves. Moving one, or adding one, is an edit here; the
 * sections don't change. Keep them in the empty space beside the content: the gaps between sections, and the side
 * margins. The margins are only 4rem wide at the narrowest computer screen, so a doodle there is at most 2.25rem
 * wide and within 1% of the edge.
 */
import type { DoodleName } from '../../assets/brand';

/** How a doodle moves: turning slowly one way, slower the other way, or not turning (it still drifts). */
export type DoodleMotion = 'turn' | 'turn-back' | 'still';

export type DoodleSpot = Readonly<{
  doodle: DoodleName;
  place: Readonly<Partial<Record<'top' | 'bottom' | 'left' | 'right', string>>>;
  /** Its width. */
  size: string;
  motion: DoodleMotion;
}>;

/** The sections that have doodles, by the name each section passes in. */
export type DoodleSection = 'desktop' | 'events' | 'mtp' | 'everythingElse' | 'resources' | 'team';

export const DOODLE_SPOTS: Readonly<Record<DoodleSection, readonly DoodleSpot[]>> = {
  desktop: [
    // By the call window's corner, and one under the next-up file to the left of the Recycle Bin, clear of it. The
    // gap under the desktop is shared with the next section's doodles, so it only gets the one.
    // The star is a set distance from the top, not a share of the height: a game opening under the call makes the
    // section taller, and the star would slide down with it.
    { doodle: 'star4', place: { top: '4.25rem', left: '34%' }, size: '2.5rem', motion: 'turn' },
    { doodle: 'loops', place: { bottom: '-1%', right: '24%' }, size: '9rem', motion: 'still' },
  ],
  events: [
    // The gap between the hero and this section's heading.
    { doodle: 'jumps', place: { top: '1.5%', left: '30%' }, size: '8rem', motion: 'still' },
    { doodle: 'star13', place: { top: '5%', right: '8%' }, size: '4.5rem', motion: 'turn' },
    { doodle: 'asterisk', place: { bottom: '3%', left: '8%' }, size: '3rem', motion: 'turn-back' },
    { doodle: 'spark', place: { bottom: '3%', right: '30%' }, size: '2.75rem', motion: 'turn' },
    { doodle: 'star4', place: { top: '55%', right: '0.75%' }, size: '2rem', motion: 'turn' },
    { doodle: 'spark', place: { top: '62%', left: '0.75%' }, size: '2rem', motion: 'turn-back' },
  ],
  mtp: [
    { doodle: 'star4', place: { top: '3%', right: '14%' }, size: '2.75rem', motion: 'turn' },
    { doodle: 'brackets', place: { top: '3%', left: '42%' }, size: '3.25rem', motion: 'still' },
    // In the margin beside the summary.
    { doodle: 'spark', place: { top: '45%', left: '0.75%' }, size: '2.25rem', motion: 'turn' },
    { doodle: 'asterisk', place: { top: '62%', right: '0.75%' }, size: '2.25rem', motion: 'turn-back' },
  ],
  everythingElse: [
    { doodle: 'loops', place: { top: '6%', right: '5%' }, size: '9rem', motion: 'still' },
    { doodle: 'asterisk', place: { top: '3%', left: '42%' }, size: '3rem', motion: 'turn' },
    { doodle: 'brackets', place: { top: '1%', left: '14%' }, size: '2.75rem', motion: 'still' },
    // The gap under the poster rows, before Resources.
    { doodle: 'star4', place: { bottom: '4%', right: '12%' }, size: '3rem', motion: 'turn' },
    { doodle: 'spark', place: { bottom: '2%', left: '30%' }, size: '2.25rem', motion: 'turn-back' },
  ],
  resources: [
    { doodle: 'star13', place: { top: '4%', left: '6%' }, size: '4rem', motion: 'turn-back' },
    { doodle: 'jumps', place: { bottom: '8%', left: '8%' }, size: '9rem', motion: 'still' },
    { doodle: 'spark', place: { top: '10%', right: '3%' }, size: '3rem', motion: 'turn' },
    { doodle: 'star4', place: { top: '62%', right: '0.75%' }, size: '2rem', motion: 'turn-back' },
  ],
  team: [
    { doodle: 'star4', place: { top: '8%', right: '8%' }, size: '3.5rem', motion: 'turn' },
    { doodle: 'asterisk', place: { top: '3%', left: '22%' }, size: '3rem', motion: 'turn-back' },
    { doodle: 'brackets', place: { bottom: '3%', right: '40%' }, size: '3.25rem', motion: 'still' },
  ],
};
