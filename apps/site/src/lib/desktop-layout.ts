/**
 * Where the desktop's four home windows sit side by side, and moving them like windows on a real desktop. The
 * desktop has five spots: two on the top row beside the club's name (`a`, `b`), and three along the bottom (`c`
 * under the name, then `d` and `e`). The call takes two spots next to each other, across the top or the bottom, or
 * two on top of each other, standing up on the left or the right of the windows. The poll, next-up.ics and
 * arcade.exe take one spot each, so every spot is always filled.
 *
 * A window dropped on another one's spot swaps places with it, and windows the call lands on move into the spots
 * it left. Windows move a spot at a time with the keyboard too, so nothing here needs a pointer.
 */
import { z } from 'zod';

export const SPOTS = ['a', 'b', 'c', 'd', 'e'] as const;
export type Spot = (typeof SPOTS)[number];

export const CALL_PLACES = ['top', 'bottom', 'left', 'right'] as const;
export type CallPlace = (typeof CALL_PLACES)[number];

/** The windows that take one spot each. */
export const SMALL_WINDOWS = ['poll', 'next', 'arcade'] as const;
export type SmallWindow = (typeof SMALL_WINDOWS)[number];

/** The windows that live on the desktop itself: the call and the three small ones. */
export const HOME_WINDOWS = ['call', ...SMALL_WINDOWS] as const;
export type HomeWindow = (typeof HOME_WINDOWS)[number];

export type Layout = Readonly<{ call: CallPlace; spots: Readonly<Record<SmallWindow, Spot>> }>;

/** How the desktop first looks: the call across the top, arcade.exe, the poll and next-up.ics along the bottom. */
export const FIRST_LAYOUT: Layout = { call: 'top', spots: { arcade: 'c', poll: 'd', next: 'e' } };

/** The two spots the call fills in each place. */
export const CALL_SPOTS: Readonly<Record<CallPlace, readonly [Spot, Spot]>> = {
  top: ['a', 'b'],
  bottom: ['d', 'e'],
  left: ['a', 'd'],
  right: ['b', 'e'],
};

// Each spot's row and column, for moving a window a spot at a time. The name sits at row 1, column 1.
const GRID: Readonly<Record<Spot, readonly [number, number]>> = {
  a: [1, 2],
  b: [1, 3],
  c: [2, 1],
  d: [2, 2],
  e: [2, 3],
};

export type Direction = 'up' | 'down' | 'left' | 'right';

const STEP: Readonly<Record<Direction, readonly [number, number]>> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

const byOrder = (a: Spot, b: Spot) => SPOTS.indexOf(a) - SPOTS.indexOf(b);
const smallAt = (layout: Layout, spot: Spot) => SMALL_WINDOWS.find((id) => layout.spots[id] === spot);
const callHas = (place: CallPlace, spot: Spot) => CALL_SPOTS[place].includes(spot);

/** Standing up, the call leaves the other column to two windows, one over the other: these spots. */
const OUTER: Readonly<Record<'left' | 'right', readonly [Spot, Spot]>> = { left: ['b', 'e'], right: ['a', 'd'] };

/** Which window grows first to fill a standing call's other column. The poll never does: it reads as well small. */
const GROWS: readonly SmallWindow[] = ['arcade', 'next'];

/**
 * The window that grows down the whole column beside a standing call, so that column has no gap in the middle, or
 * null while the call lies across. Two windows share that column and the poll is never the one to grow, so with the
 * call standing there is always one.
 */
export function tallWindow(layout: Layout): SmallWindow | null {
  if (layout.call === 'top' || layout.call === 'bottom') return null;
  const column = OUTER[layout.call];
  return GROWS.find((id) => column.includes(layout.spots[id])) ?? null;
}

/** The spots a small window can go to: any the call isn't in. */
export function openSpots(layout: Layout): readonly Spot[] {
  return SPOTS.filter((spot) => !callHas(layout.call, spot));
}

/** `id` moved to `spot`, swapping with the window there. A spot under the call leaves the layout as it was. */
export function moveSmall(layout: Layout, id: SmallWindow, spot: Spot): Layout {
  const from = layout.spots[id];
  if (spot === from || callHas(layout.call, spot)) return layout;
  const other = smallAt(layout, spot);
  const spots = { ...layout.spots, [id]: spot };
  if (other) spots[other] = from;
  return { ...layout, spots };
}

/** The call moved to `place`; the windows in its way move into the spots it left, in reading order. */
export function moveCall(layout: Layout, place: CallPlace): Layout {
  if (place === layout.call) return layout;
  const taken = CALL_SPOTS[place];
  const freed = CALL_SPOTS[layout.call].filter((spot) => !taken.includes(spot)).sort(byOrder);
  const inTheWay = SMALL_WINDOWS.filter((id) => taken.includes(layout.spots[id])).sort((a, b) =>
    byOrder(layout.spots[a], layout.spots[b]),
  );
  const spots = { ...layout.spots };
  inTheWay.forEach((id, index) => {
    const spot = freed[index];
    if (spot) spots[id] = spot;
  });
  return { call: place, spots };
}

/**
 * The layout after one press of an arrow key on `id`'s title bar. The call goes to the side it was pushed to
 * (across the top or bottom, standing on the left or right); a small window goes to the next spot that way the call
 * isn't in, and stays put at the desktop's edge.
 */
export function step(layout: Layout, id: HomeWindow, direction: Direction): Layout {
  const where: Readonly<Record<Direction, CallPlace>> = { up: 'top', down: 'bottom', left: 'left', right: 'right' };
  if (id === 'call') return moveCall(layout, where[direction]);
  const [rows, columns] = STEP[direction];
  let [row, column] = GRID[layout.spots[id]];
  for (;;) {
    row += rows;
    column += columns;
    const spot = SPOTS.find((each) => GRID[each][0] === row && GRID[each][1] === column);
    if (row < 1 || row > 2 || column < 1 || column > 3) return layout;
    if (spot && !callHas(layout.call, spot)) return moveSmall(layout, id, spot);
  }
}

/** A point on the page, like the middle of a window being dragged. */
export type Point = Readonly<{ x: number; y: number }>;
/** A box on the page, as `getBoundingClientRect` gives it. */
export type Box = Readonly<{ left: number; top: number; width: number; height: number }>;

/** The middle of `box`. */
export const middle = (box: Box): Point => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

const contains = (box: Box, point: Point) =>
  point.x >= box.left && point.x <= box.left + box.width && point.y >= box.top && point.y <= box.top + box.height;

/** Of `choices`, the one whose box `point` is inside, or null between them: where a dragged window would land. */
export function inside<T>(point: Point, choices: readonly Readonly<{ choice: T; box: Box }>[]): T | null {
  return choices.find(({ box }) => contains(box, point))?.choice ?? null;
}

/**
 * How far from the middle of the windows' room (as a share of half its width or height) the call's middle has to
 * be dragged before it goes anywhere. Inside it, the call stays where it is.
 */
export const CALL_STILL = 0.2;

/**
 * Where the call goes when its middle is dragged to `point`, reading the windows' `room` as a plus sign: its left
 * and right arms stand the call up on that side, its top and bottom arms lay it across. Near the middle, where the
 * arms meet, it's null and the call stays put, so a slow drag never flips it back and forth.
 */
export function callZone(point: Point, room: Box): CallPlace | null {
  const centre = middle(room);
  const across = (point.x - centre.x) / (room.width / 2);
  const down = (point.y - centre.y) / (room.height / 2);
  if (Math.max(Math.abs(across), Math.abs(down)) < CALL_STILL) return null;
  if (Math.abs(across) > Math.abs(down)) return across < 0 ? 'left' : 'right';
  return down < 0 ? 'top' : 'bottom';
}

/** The box covering both of `boxes`: the room the call fills across two spots. */
export function around(first: Box, second: Box): Box {
  const left = Math.min(first.left, second.left);
  const top = Math.min(first.top, second.top);
  const right = Math.max(first.left + first.width, second.left + second.width);
  const bottom = Math.max(first.top + first.height, second.top + second.height);
  return { left, top, width: right - left, height: bottom - top };
}

const SpotSchema = z.enum(SPOTS);
const LayoutSchema = z.object({
  call: z.enum(CALL_PLACES),
  spots: z.object({ poll: SpotSchema, next: SpotSchema, arcade: SpotSchema }),
});

/** A layout read back from storage, or null when it isn't one the desktop can show (two windows in one spot). */
export function readLayout(value: unknown): Layout | null {
  const parsed = LayoutSchema.safeParse(value);
  if (!parsed.success) return null;
  const layout = parsed.data;
  const used = SMALL_WINDOWS.map((id) => layout.spots[id]);
  const fits = new Set(used).size === used.length && used.every((spot) => !callHas(layout.call, spot));
  return fits ? layout : null;
}
