/**
 * How the lit group's pictures land beside the credits. The group's two stills from events go in the space on the
 * left (under the heading on a wide screen, the only side with room to show them big): the pair together at the
 * top, middle or bottom of that space, the second overlapping the bottom of the first by its own amount, or apart,
 * one at the top and one at the bottom; each still to one side and tilted its own way, so groups in a row don't
 * land the same way. The prints go down the right, all the same size, each at its own tilt and (on the widest
 * layout) nudged a little sideways, so a group looks hand-pinned rather than lined up. Spreads are used in turn; a
 * new spread is one more entry.
 */

/** A print: its tilt in degrees and its sideways nudge in rem. */
export type PrintSlot = Readonly<{ tilt: number; nudge: number }>;

/** A still: the side of its space it leans to, and its tilt in degrees. */
export type StillSlot = Readonly<{ side: 'start' | 'end'; tilt: number }>;

/**
 * The two stills: where the pair lands in its space (together at the top, middle or bottom, or `apart`: the first
 * at the top and the second at the bottom), then each one. Together, the second overlaps the first by `overlap`
 * rem; apart, `overlap` isn't used.
 */
export type StillPair = Readonly<{
  at: 'top' | 'middle' | 'bottom' | 'apart';
  first: StillSlot;
  second: StillSlot & Readonly<{ overlap: number }>;
}>;

/** One way for a group to land: up to three prints, and the two stills. */
export type Spread = Readonly<{ prints: readonly PrintSlot[]; stills: StillPair }>;

export const CREDIT_SPREADS: readonly Spread[] = [
  {
    prints: [
      { tilt: 4, nudge: 0.5 },
      { tilt: -3, nudge: -1 },
      { tilt: 3, nudge: 0.75 },
    ],
    stills: { at: 'top', first: { side: 'start', tilt: -3 }, second: { side: 'end', tilt: 2, overlap: 1.5 } },
  },
  {
    prints: [
      { tilt: -2, nudge: 1 },
      { tilt: 5, nudge: -0.75 },
      { tilt: -4, nudge: 0.5 },
    ],
    stills: { at: 'apart', first: { side: 'start', tilt: -4 }, second: { side: 'end', tilt: 3, overlap: 0 } },
  },
  {
    prints: [
      { tilt: -5, nudge: -0.75 },
      { tilt: 4, nudge: 1 },
      { tilt: -3, nudge: -0.5 },
    ],
    stills: { at: 'bottom', first: { side: 'end', tilt: 2 }, second: { side: 'start', tilt: -4, overlap: 2 } },
  },
  {
    prints: [
      { tilt: 3, nudge: -0.5 },
      { tilt: -4, nudge: 0.75 },
      { tilt: 5, nudge: -1 },
    ],
    stills: { at: 'middle', first: { side: 'end', tilt: -1 }, second: { side: 'start', tilt: 3, overlap: 1 } },
  },
  {
    prints: [
      { tilt: 3, nudge: -1 },
      { tilt: -3, nudge: 0.5 },
      { tilt: 4, nudge: -0.25 },
    ],
    stills: { at: 'apart', first: { side: 'end', tilt: 2 }, second: { side: 'start', tilt: -2, overlap: 0 } },
  },
];
