/**
 * Where the desktop's four home windows sit side by side, and moving them like windows on a real desktop. The
 * desktop has five spots: two on the top row beside the club's name (`a`, `b`), and three along the bottom (`c`
 * under the name, then `d` and `e`). The call takes two spots next to each other, across the top or the bottom, or
 * two on top of each other, standing up on the left or the right of the windows. The poll, next-up.ics and
 * arcade.exe take one spot each, so with every window on the desktop every spot is filled.
 *
 * A window in the dock holds no spot: the others can move into it. It keeps the one it was in, and coming back it
 * goes there again, moving whichever window took it into a free spot nearby; the call comes back to its place the
 * same way, over whatever is in its two spots. There is always room, as the call's two spots and the three small
 * windows' make five. Windows the call lands on move into the free spots. Windows move with the keyboard too, so
 * nothing here needs a pointer.
 *
 * Wherever the call isn't lying across a column of windows (`a` over `d`, `b` over `e`), that column has a middle
 * row as well, and arcade.exe and next-up.ics come in three sizes there: small, medium (its spot and the middle) or
 * full (the whole column, only while no other window is in it). Where the visitor drops one picks its spot and
 * size. Two windows sharing a column fill it, one medium and one small: the visitor picks which, but the poll is
 * always the small one.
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

/** The windows that come in more than one size, first choice first. The poll doesn't: it reads as well small. */
export const SIZABLE = ['arcade', 'next'] as const;
export type SizableWindow = (typeof SIZABLE)[number];

export const SIZES = ['small', 'medium', 'full'] as const;
export type Size = (typeof SIZES)[number];

/**
 * Where the call is, and where each small window is (or, in the dock, where it was). `sizes` is the size the
 * visitor last gave arcade.exe and next-up.ics, kept for whenever their column has room (`sizesOf`).
 */
export type Layout = Readonly<{
  call: CallPlace;
  spots: Readonly<Record<SmallWindow, Spot>>;
  sizes?: Readonly<Partial<Record<SizableWindow, Size>>>;
}>;

/** The home windows on the desktop, not in the dock. Every one, unless the dock is said to hold some. */
export type OnDesktop = readonly HomeWindow[];

/** How the desktop first looks: the call across the top, arcade.exe, the poll and next-up.ics along the bottom. */
export const FIRST_LAYOUT: Layout = { call: 'top', spots: { arcade: 'c', poll: 'd', next: 'e' } };

/** The two spots the call fills in each place. */
export const CALL_SPOTS: Readonly<Record<CallPlace, readonly [Spot, Spot]>> = {
  top: ['a', 'b'],
  bottom: ['d', 'e'],
  left: ['a', 'd'],
  right: ['b', 'e'],
};

/** The two columns of windows, each its top spot and its bottom one. Spot `c`, under the name, is on its own. */
export const COLUMNS: readonly (readonly [Spot, Spot])[] = [
  ['a', 'd'],
  ['b', 'e'],
];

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
const callHas = (place: CallPlace, spot: Spot) => CALL_SPOTS[place].includes(spot);
const isSizable = (id: SmallWindow): id is SizableWindow => SIZABLE.some((each) => each === id);
const columnOf = (spot: Spot) => COLUMNS.find((column) => column.includes(spot));
/** The other spot in `spot`'s column, if it has one. */
const besideOf = (spot: Spot) => columnOf(spot)?.find((each) => each !== spot);
/** The small windows on the desktop. */
const smallOn = (onDesktop: OnDesktop) => SMALL_WINDOWS.filter((id) => onDesktop.includes(id));
const without = (onDesktop: OnDesktop, id: HomeWindow) => onDesktop.filter((each) => each !== id);
/** Whether `spot` is under the call, while the call is on the desktop. */
const underCall = (layout: Layout, onDesktop: OnDesktop, spot: Spot) =>
  onDesktop.includes('call') && callHas(layout.call, spot);
/** The small window on the desktop in `spot`, if any. */
const smallAt = (layout: Layout, onDesktop: OnDesktop, spot: Spot) =>
  smallOn(onDesktop).find((id) => layout.spots[id] === spot);
/** Whether a column has its middle row free for a window to grow into: the call isn't in either of its spots. */
const roomy = (layout: Layout, onDesktop: OnDesktop, column: readonly Spot[]) =>
  column.every((spot) => !underCall(layout, onDesktop, spot));

/**
 * The size each small window shows at. In a column with room to grow, a window alone there has the size the
 * visitor gave it; two sharing it fill it, the one the visitor made bigger medium and the other small (arcade.exe
 * medium if neither was, and always the one that isn't the poll). Anywhere else, every window is small.
 */
export function sizesOf(layout: Layout, onDesktop: OnDesktop = HOME_WINDOWS): Readonly<Record<SmallWindow, Size>> {
  const sizes: Record<SmallWindow, Size> = { poll: 'small', next: 'small', arcade: 'small' };
  const wish = (id: SizableWindow) => layout.sizes?.[id] ?? 'small';
  for (const column of COLUMNS) {
    if (!roomy(layout, onDesktop, column)) continue;
    const here = smallOn(onDesktop).filter((id) => column.includes(layout.spots[id]));
    const sizable = SIZABLE.filter((id) => here.includes(id));
    const [alone] = sizable;
    if (here.length === 1 && alone) sizes[alone] = wish(alone);
    if (here.length !== 2 || !alone) continue;
    sizes[sizable.find((id) => wish(id) !== 'small') ?? alone] = 'medium';
  }
  return sizes;
}

/** The spots a full window fills besides its own: free to move into, as a last resort (it shrinks to make room). */
function spareSpots(layout: Layout, onDesktop: OnDesktop): readonly Spot[] {
  const sizes = sizesOf(layout, onDesktop);
  return smallOn(onDesktop).flatMap((id) => {
    const beside = besideOf(layout.spots[id]);
    return sizes[id] === 'full' && beside ? [beside] : [];
  });
}

/** The spots no window on the desktop is in or fills. */
export function freeSpots(layout: Layout, onDesktop: OnDesktop = HOME_WINDOWS): readonly Spot[] {
  const spare = spareSpots(layout, onDesktop);
  return SPOTS.filter(
    (spot) => !underCall(layout, onDesktop, spot) && !smallAt(layout, onDesktop, spot) && !spare.includes(spot),
  );
}

/** Of the `free` spots, the one closest to `spot` on the grid; between two as close, the first in reading order. */
function nearest(spot: Spot, free: readonly Spot[]): Spot | undefined {
  const [row, column] = GRID[spot];
  const distance = (other: Spot) => Math.abs(GRID[other][0] - row) + Math.abs(GRID[other][1] - column);
  return [...free].sort((a, b) => distance(a) - distance(b) || byOrder(a, b))[0];
}

/** The spots a small window can go to: any the call isn't in. */
export function openSpots(layout: Layout, onDesktop: OnDesktop = HOME_WINDOWS): readonly Spot[] {
  return SPOTS.filter((spot) => !underCall(layout, onDesktop, spot));
}

/**
 * `id` moved to `spot`. A window already there moves to the other spot in its column when that one is free, as a
 * window alone in a column makes room by sliding along it; otherwise it swaps places with `id`. A spot under the
 * call leaves the layout as it was.
 */
export function moveSmall(
  layout: Layout,
  id: SmallWindow,
  spot: Spot,
  onDesktop: OnDesktop = HOME_WINDOWS,
): Layout {
  const from = layout.spots[id];
  if (spot === from || underCall(layout, onDesktop, spot)) return layout;
  const others = without(onDesktop, id);
  const other = smallAt(layout, others, spot);
  const spots = { ...layout.spots, [id]: spot };
  if (other) {
    const beside = besideOf(spot);
    const slides = beside && !underCall(layout, onDesktop, beside) && !smallAt(layout, others, beside);
    spots[other] = slides ? beside : from;
  }
  return { ...layout, spots };
}

/** What `clear` keeps out of: the spots being taken and any still under the call, and which to try first. */
type Clearing = Readonly<{ taken: readonly Spot[]; blocked?: readonly Spot[]; first?: readonly Spot[] }>;

/**
 * The small windows on the desktop in the spots being `taken` moved out of the way, each into the free spot nearest
 * it, trying the `first` spots before the rest (the ones the call has just left). With no free spot left, a window
 * goes beside a full one, which shrinks to make room. One with nowhere at all to go stays put.
 */
function clear(layout: Layout, onDesktop: OnDesktop, { taken, blocked = [], first = [] }: Clearing) {
  const inTheWay = smallOn(onDesktop)
    .filter((id) => taken.includes(layout.spots[id]))
    .sort((a, b) => byOrder(layout.spots[a], layout.spots[b]));
  const held = new Set(smallOn(onDesktop).flatMap((id) => (inTheWay.includes(id) ? [] : [layout.spots[id]])));
  const open = (spot: Spot) => !taken.includes(spot) && !blocked.includes(spot) && !held.has(spot);
  let spare = spareSpots(layout, onDesktop).filter(open);
  let free = SPOTS.filter((spot) => open(spot) && !spare.includes(spot));
  const spots = { ...layout.spots };
  for (const id of inTheWay) {
    const preferred = free.filter((spot) => first.includes(spot));
    const spot = nearest(spots[id], preferred.length > 0 ? preferred : free) ?? nearest(spots[id], spare);
    if (!spot) continue;
    spots[id] = spot;
    free = free.filter((each) => each !== spot);
    spare = spare.filter((each) => each !== spot);
  }
  return spots;
}

/** The call moved to `place`; the windows in its way move into the spots it left, else the nearest free ones. */
export function moveCall(layout: Layout, place: CallPlace, onDesktop: OnDesktop = HOME_WINDOWS): Layout {
  if (place === layout.call) return layout;
  const spots = clear(layout, onDesktop, { taken: CALL_SPOTS[place], first: CALL_SPOTS[layout.call] });
  return { ...layout, call: place, spots };
}

/**
 * `id` back on the desktop out of the dock, where it was: the call over its two spots and a small window in its
 * own, each moving any window there into the free spot nearest it. A small window whose spot the call has taken
 * since goes to the free spot nearest it instead. `onDesktop` is who is on the desktop besides it.
 */
export function bringBack(layout: Layout, id: HomeWindow, onDesktop: OnDesktop): Layout {
  const others = without(onDesktop, id);
  if (id === 'call') return { ...layout, spots: clear(layout, others, { taken: CALL_SPOTS[layout.call] }) };
  const spot = layout.spots[id];
  if (underCall(layout, others, spot)) {
    const free = nearest(spot, freeSpots(layout, others)) ?? nearest(spot, spareSpots(layout, others));
    return free ? { ...layout, spots: { ...layout.spots, [id]: free } } : layout;
  }
  const blocked = others.includes('call') ? CALL_SPOTS[layout.call] : [];
  return { ...layout, spots: clear(layout, others, { taken: [spot], blocked }) };
}

/** Where a small window is being put: a spot, and for arcade.exe and next-up.ics the size to show at there. */
export type Aim = Readonly<{ spot: Spot; size: Size }>;

/**
 * `id` put where the visitor `aim`ed it. It goes full only with the column to itself: beside another window it is
 * medium instead, and never pushes that one out. The window sharing its column, if it can grow, takes the size `id`
 * didn't: medium beside a small one, small beside a bigger one. The poll, and a window where there's no room to
 * grow, is always small. A spot under the call changes nothing.
 */
export function place(layout: Layout, id: SmallWindow, aim: Aim, onDesktop: OnDesktop = HOME_WINDOWS): Layout {
  const column = columnOf(aim.spot);
  if (underCall(layout, onDesktop, aim.spot)) return layout;
  const grows = isSizable(id) && column !== undefined && roomy(layout, onDesktop, column);
  const moved = moveSmall(layout, id, aim.spot, onDesktop);
  const partner = column && smallOn(without(onDesktop, id)).find((other) => column.includes(moved.spots[other]));
  const wanted = grows ? aim.size : 'small';
  const size = wanted === 'full' && partner ? 'medium' : wanted;
  const sizes: Partial<Record<SizableWindow, Size>> = { ...layout.sizes };
  if (isSizable(id)) sizes[id] = size;
  if (grows && partner && isSizable(partner)) sizes[partner] = size === 'small' ? 'medium' : 'small';
  const next: Layout = { ...moved, sizes };
  return sameLayout(next, layout) ? layout : next;
}

/** Whether two layouts put every window in the same place at the same size. */
export function sameLayout(a: Layout, b: Layout): boolean {
  const sizeOf = (layout: Layout, id: SizableWindow) => layout.sizes?.[id] ?? 'small';
  return (
    a.call === b.call &&
    SMALL_WINDOWS.every((id) => a.spots[id] === b.spots[id]) &&
    SIZABLE.every((id) => sizeOf(a, id) === sizeOf(b, id))
  );
}

/**
 * Up a column with room to grow, from top to bottom, the five places arcade.exe and next-up.ics can be put: small
 * at the top, medium from the top, full, medium from the bottom, small at the bottom. Sharing the column with
 * another window, there is no full: four places. The poll has two: the top and the bottom. Each is the index of the
 * spot in the column and the size.
 */
const RUNGS: Readonly<Record<'sizable' | 'shared' | 'small', readonly (readonly [0 | 1, Size])[]>> = {
  sizable: [
    [0, 'small'],
    [0, 'medium'],
    [0, 'full'],
    [1, 'medium'],
    [1, 'small'],
  ],
  shared: [
    [0, 'small'],
    [0, 'medium'],
    [1, 'medium'],
    [1, 'small'],
  ],
  small: [
    [0, 'small'],
    [1, 'small'],
  ],
};

/**
 * The layout after one press of an arrow key on `id`'s title bar. The call goes to the side it was pushed to
 * (across the top or bottom, standing on the left or right). Up and down in a column with room to grow,
 * arcade.exe and next-up.ics go through its five places, skipping any that would change nothing; otherwise a small
 * window goes to the next spot that way the call isn't in, and stays put at the desktop's edge.
 */
export function step(
  layout: Layout,
  id: HomeWindow,
  direction: Direction,
  onDesktop: OnDesktop = HOME_WINDOWS,
): Layout {
  const where: Readonly<Record<Direction, CallPlace>> = { up: 'top', down: 'bottom', left: 'left', right: 'right' };
  if (id === 'call') return moveCall(layout, where[direction], onDesktop);
  const column = columnOf(layout.spots[id]);
  const vertical = direction === 'up' || direction === 'down';
  if (vertical && isSizable(id) && column && roomy(layout, onDesktop, column)) {
    return climb(layout, id, column, direction === 'down' ? 1 : -1, onDesktop);
  }
  const [rows, columns] = STEP[direction];
  let [row, gridColumn] = GRID[layout.spots[id]];
  for (;;) {
    row += rows;
    gridColumn += columns;
    const spot = SPOTS.find((each) => GRID[each][0] === row && GRID[each][1] === gridColumn);
    if (row < 1 || row > 2 || gridColumn < 1 || gridColumn > 3) return layout;
    if (spot && !underCall(layout, onDesktop, spot)) return moveSmall(layout, id, spot, onDesktop);
  }
}

/** `id` moved `by` one of its column's five places, or more where the next would change nothing. */
function climb(
  layout: Layout,
  id: SizableWindow,
  column: readonly [Spot, Spot],
  by: 1 | -1,
  onDesktop: OnDesktop,
): Layout {
  const rungs = RUNGS.sizable;
  const size = sizesOf(layout, onDesktop)[id];
  const index = column.indexOf(layout.spots[id]);
  let rung = rungs.findIndex(([at, each]) => each === size && (size === 'full' || at === index));
  for (rung += by; rung >= 0 && rung < rungs.length; rung += by) {
    const [at, each] = rungs[rung] ?? [0, 'small'];
    const next = place(layout, id, { spot: column[at], size: each }, onDesktop);
    if (!sameLayout(sizesShown(next, onDesktop), sizesShown(layout, onDesktop))) return next;
  }
  return layout;
}

/** `layout` with each sizable window's size as shown, for telling whether a move changes what the visitor sees. */
function sizesShown(layout: Layout, onDesktop: OnDesktop): Layout {
  const sizes = sizesOf(layout, onDesktop);
  return { ...layout, sizes: { arcade: sizes.arcade, next: sizes.next } };
}

/** A point on the page, like the pointer dragging a window. */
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
 * Where `id` would be put with the pointer dragging it at `point`, given each spot's box, or null when it isn't
 * over anywhere it can go. Over a column with room to grow, the column reads in bands from top to bottom (`RUNGS`):
 * five for arcade.exe and next-up.ics (four, without full, when another window is in the column), two for the poll.
 * Anywhere else, the open spot the pointer is over.
 */
export function aimAt(
  layout: Layout,
  id: SmallWindow,
  point: Point,
  spots: ReadonlyMap<Spot, Box>,
  onDesktop: OnDesktop = HOME_WINDOWS,
): Aim | null {
  for (const column of COLUMNS) {
    const [top, bottom] = column.map((spot) => spots.get(spot));
    if (!top || !bottom || !roomy(layout, onDesktop, column)) continue;
    const room = around(top, bottom);
    if (!contains(room, point)) continue;
    const shared = smallOn(without(onDesktop, id)).some((other) => column.includes(layout.spots[other]));
    const rungs = RUNGS[isSizable(id) ? (shared ? 'shared' : 'sizable') : 'small'];
    const share = room.height > 0 ? (point.y - room.top) / room.height : 0;
    const [at, size] = rungs[Math.min(rungs.length - 1, Math.floor(share * rungs.length))] ?? [0, 'small'];
    return { spot: column[at], size };
  }
  const open = openSpots(layout, onDesktop).flatMap((spot) => {
    const box = spots.get(spot);
    return box ? [{ choice: spot, box }] : [];
  });
  const spot = inside(point, open);
  return spot ? { spot, size: 'small' } : null;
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
const SizeSchema = z.enum(SIZES);
const LayoutSchema = z.object({
  call: z.enum(CALL_PLACES),
  spots: z.object({ poll: SpotSchema, next: SpotSchema, arcade: SpotSchema }),
  sizes: z.object({ arcade: SizeSchema.optional(), next: SizeSchema.optional() }).optional(),
});

/**
 * A layout read back from storage, or null when it isn't one the desktop can show: two windows on the desktop in one
 * spot, or one under the call. Windows in the dock (left out of `onDesktop`) can be kept in a spot another took.
 */
export function readLayout(value: unknown, onDesktop: OnDesktop = HOME_WINDOWS): Layout | null {
  const parsed = LayoutSchema.safeParse(value);
  if (!parsed.success) return null;
  const { call, spots, sizes } = parsed.data;
  const layout: Layout = sizes ? { call, spots, sizes } : { call, spots };
  const used = smallOn(onDesktop).map((id) => layout.spots[id]);
  const fits = new Set(used).size === used.length && used.every((spot) => !underCall(layout, onDesktop, spot));
  return fits ? layout : null;
}
