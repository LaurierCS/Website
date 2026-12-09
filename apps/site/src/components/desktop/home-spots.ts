/**
 * Where each of the desktop's spots is on the grid side by side, as classes the window there carries. The grid has
 * three columns (the club's name and arcade.exe's column, the wide one and the narrow one) and three rows: the top
 * row, a row between for the call to stretch over, and the bottom row. The script moves windows by changing their
 * `data-spot` (or the call's `data-place`); these classes do the rest. See `lib/desktop-layout.ts`.
 */

/**
 * On a small window: the spot it is in, at the one height every small window has, whatever it holds. Grown beside
 * a standing call (`data-tall`), it also takes the middle row, from the top spot down or from the bottom spot up,
 * and sizes to that room instead.
 */
export const SPOT_PLACE = [
  'desk:data-[spot=a]:col-start-2 desk:data-[spot=a]:row-start-1',
  'desk:data-[spot=b]:col-start-3 desk:data-[spot=b]:row-start-1',
  'desk:data-[spot=c]:col-start-1 desk:data-[spot=c]:row-start-3',
  'desk:data-[spot=d]:col-start-2 desk:data-[spot=d]:row-start-3',
  'desk:data-[spot=e]:col-start-3 desk:data-[spot=e]:row-start-3',
  'desk:h-(--window-small) desk:data-tall:h-auto desk:data-tall:contain-size',
  'desk:data-tall:data-[spot=a]:row-start-1 desk:data-tall:data-[spot=a]:row-span-2',
  'desk:data-tall:data-[spot=b]:row-start-1 desk:data-tall:data-[spot=b]:row-span-2',
  'desk:data-tall:data-[spot=d]:row-start-2 desk:data-tall:data-[spot=d]:row-span-2',
  'desk:data-tall:data-[spot=e]:row-start-2 desk:data-tall:data-[spot=e]:row-span-2',
].join(' ');

/** On the call: across the top or the bottom, or standing in the wide column on the left or right. */
export const CALL_PLACE = [
  'desk:data-[place=top]:col-span-2 desk:data-[place=top]:col-start-2',
  'desk:data-[place=top]:row-span-2 desk:data-[place=top]:row-start-1',
  'desk:data-[place=bottom]:col-span-2 desk:data-[place=bottom]:col-start-2',
  'desk:data-[place=bottom]:row-span-2 desk:data-[place=bottom]:row-start-2',
  'desk:data-[place=left]:col-span-1 desk:data-[place=left]:col-start-2',
  'desk:data-[place=left]:row-span-3 desk:data-[place=left]:row-start-1',
  'desk:data-[place=right]:col-span-1 desk:data-[place=right]:col-start-3',
  'desk:data-[place=right]:row-span-3 desk:data-[place=right]:row-start-1',
].join(' ');

/** The empty marker in each spot that the script reads the spot's box from. */
export const SPOT_BOX: Readonly<Record<'a' | 'b' | 'c' | 'd' | 'e', string>> = {
  a: 'desk:col-start-2 desk:row-start-1',
  b: 'desk:col-start-3 desk:row-start-1',
  c: 'desk:col-start-1 desk:row-start-3',
  d: 'desk:col-start-2 desk:row-start-3',
  e: 'desk:col-start-3 desk:row-start-3',
};

/** A home window side by side: hidden while in the dock (its spot kept), lifted over the others while dragged. */
export const HOME_WINDOW = 'desk:data-away:invisible desk:data-dragging:z-30';
