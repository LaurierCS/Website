import { describe, expect, it } from 'vitest';
import {
  aimAt,
  around,
  bringBack,
  callZone,
  FIRST_LAYOUT,
  freeSpots,
  inside,
  type Layout,
  moveCall,
  moveSmall,
  openSpots,
  place,
  readLayout,
  sizesOf,
  step,
} from '../../src/lib/desktop-layout';

// Who's on the desktop with one window in the dock.
const NO_CALL = ['poll', 'next', 'arcade'] as const;
const NO_POLL = ['call', 'next', 'arcade'] as const;

const box = (left: number, top: number, width = 10, height = 10) => ({ left, top, width, height });

describe('the desktop layout', () => {
  it('starts with the call across the top and the small windows along the bottom', () => {
    expect(FIRST_LAYOUT).toEqual({ call: 'top', spots: { arcade: 'c', poll: 'd', next: 'e' } });
    expect(openSpots(FIRST_LAYOUT)).toEqual(['c', 'd', 'e']);
  });

  it('swaps two small windows when one is dropped on the other', () => {
    expect(moveSmall(FIRST_LAYOUT, 'poll', 'c').spots).toEqual({ arcade: 'd', poll: 'c', next: 'e' });
  });

  it('leaves a small window where it was when dropped under the call or on its own spot', () => {
    expect(moveSmall(FIRST_LAYOUT, 'poll', 'a')).toBe(FIRST_LAYOUT);
    expect(moveSmall(FIRST_LAYOUT, 'poll', 'd')).toBe(FIRST_LAYOUT);
  });

  it('moves the windows in the call’s way into the spots it left, in reading order', () => {
    const bottom = { call: 'bottom', spots: { arcade: 'c', poll: 'a', next: 'b' } };
    expect(moveCall(FIRST_LAYOUT, 'bottom')).toEqual(bottom);
  });

  it('stands the call up in a column, moving only the window in its way', () => {
    expect(moveCall(FIRST_LAYOUT, 'left')).toEqual({ call: 'left', spots: { arcade: 'c', poll: 'b', next: 'e' } });
    expect(moveCall(FIRST_LAYOUT, 'right')).toEqual({ call: 'right', spots: { arcade: 'c', poll: 'd', next: 'a' } });
  });

  it('keeps the layout as it is when the call goes where it already is', () => {
    expect(moveCall(FIRST_LAYOUT, 'top')).toBe(FIRST_LAYOUT);
  });

  it('moves the call with the arrow keys to the side pushed', () => {
    expect(step(FIRST_LAYOUT, 'call', 'down').call).toBe('bottom');
    expect(step(FIRST_LAYOUT, 'call', 'left').call).toBe('left');
  });

  it('moves a small window to the next open spot with the arrow keys, skipping the call', () => {
    expect(step(FIRST_LAYOUT, 'poll', 'left').spots.poll).toBe('c');
    expect(step(FIRST_LAYOUT, 'poll', 'right').spots.poll).toBe('e');
    const standing: Layout = moveCall(FIRST_LAYOUT, 'left');
    expect(step(standing, 'arcade', 'right').spots.arcade).toBe('e');
  });

  it('keeps a small window put at the edge of the desktop or under the name', () => {
    expect(step(FIRST_LAYOUT, 'next', 'right')).toBe(FIRST_LAYOUT);
    expect(step(FIRST_LAYOUT, 'arcade', 'up')).toBe(FIRST_LAYOUT);
    expect(step(FIRST_LAYOUT, 'poll', 'up')).toBe(FIRST_LAYOUT);
  });

  it('picks the choice whose box a point is inside, and none between the boxes', () => {
    const choices = [
      { choice: 'left', box: box(0, 0) },
      { choice: 'right', box: box(100, 0) },
    ];
    expect(inside({ x: 105, y: 5 }, choices)).toBe('right');
    expect(inside({ x: 50, y: 5 }, choices)).toBeNull();
  });

  it('reads the room as a plus sign for the call: sides stand it up, top and bottom lay it across', () => {
    const room = box(0, 0, 1000, 600);
    expect(callZone({ x: 100, y: 300 }, room)).toBe('left');
    expect(callZone({ x: 900, y: 280 }, room)).toBe('right');
    expect(callZone({ x: 520, y: 50 }, room)).toBe('top');
    expect(callZone({ x: 480, y: 560 }, room)).toBe('bottom');
  });

  it('keeps the call where it is while its middle is near the middle of the room', () => {
    expect(callZone({ x: 540, y: 330 }, box(0, 0, 1000, 600))).toBeNull();
  });

  it('works out the box covering two spots', () => {
    expect(around(box(0, 0, 10, 10), box(20, 30, 10, 10))).toEqual(box(0, 0, 30, 40));
  });

  it('reads back a stored layout, and turns down one with two windows in a spot or one under the call', () => {
    expect(readLayout(FIRST_LAYOUT)).toEqual(FIRST_LAYOUT);
    expect(readLayout({ call: 'top', spots: { arcade: 'c', poll: 'c', next: 'e' } })).toBeNull();
    expect(readLayout({ call: 'top', spots: { arcade: 'a', poll: 'd', next: 'e' } })).toBeNull();
    expect(readLayout({ call: 'sideways' })).toBeNull();
  });

  it('keeps a window in the dock in a spot another window took, but never two on the desktop in one', () => {
    const taken = { call: 'top', spots: { arcade: 'c', poll: 'c', next: 'e' } };
    expect(readLayout(taken, ['call', 'arcade', 'next'])).toEqual(taken);
    expect(readLayout(taken, ['call', 'arcade', 'poll'])).toBeNull();
  });
});

describe('windows in the dock', () => {
  it('leave their spot free, and the call its two', () => {
    expect(freeSpots(FIRST_LAYOUT)).toEqual([]);
    expect(freeSpots(FIRST_LAYOUT, NO_POLL)).toEqual(['d']);
    expect(freeSpots(FIRST_LAYOUT, NO_CALL)).toEqual(['a', 'b']);
  });

  it('let the others move into their spot, without swapping', () => {
    expect(moveSmall(FIRST_LAYOUT, 'next', 'd', NO_POLL).spots).toEqual({ arcade: 'c', poll: 'd', next: 'd' });
    expect(moveSmall(FIRST_LAYOUT, 'arcade', 'a', NO_CALL).spots).toEqual({ arcade: 'a', poll: 'd', next: 'e' });
  });

  it('let a window step into a free spot with the arrow keys, and past the call’s while it is away', () => {
    // Up its column, now with room to grow, next-up.ics goes medium, full, medium from the top, then small there.
    let up = FIRST_LAYOUT;
    for (let press = 0; press < 4; press += 1) up = step(up, 'next', 'up', NO_CALL);
    expect(up.spots.next).toBe('b');
    expect(sizesOf(up, NO_CALL).next).toBe('small');
    expect(step(FIRST_LAYOUT, 'arcade', 'right', NO_POLL).spots).toEqual({ arcade: 'd', poll: 'd', next: 'e' });
  });

  it('come back to their spot, moving the window that took it into the free spot nearest', () => {
    // The poll went into the dock and next-up.ics took its spot; next-up's own is free again.
    const taken: Layout = { call: 'top', spots: { arcade: 'c', poll: 'd', next: 'd' } };
    expect(bringBack(taken, 'poll', NO_POLL).spots).toEqual({ arcade: 'c', poll: 'd', next: 'e' });
  });

  it('come back somewhere free when the call has moved over their spot', () => {
    const covered: Layout = { call: 'bottom', spots: { arcade: 'c', poll: 'd', next: 'a' } };
    expect(bringBack(covered, 'poll', NO_POLL).spots.poll).toBe('b');
  });

  it('bring the call back to its place, the windows in its way going into the free spots', () => {
    // With the call away, next-up.ics and the poll moved up into its spots across the top.
    const filled: Layout = { call: 'top', spots: { arcade: 'c', poll: 'a', next: 'b' } };
    expect(bringBack(filled, 'call', NO_CALL).spots).toEqual({ arcade: 'c', poll: 'd', next: 'e' });
  });

  it('stay where they are when nothing is in the way', () => {
    expect(bringBack(FIRST_LAYOUT, 'poll', NO_POLL)).toEqual(FIRST_LAYOUT);
  });
});

describe('window sizes', () => {
  // The call standing on the left, with arcade.exe over next-up.ics beside it and the poll under the name.
  const standing: Layout = { call: 'left', spots: { arcade: 'b', next: 'e', poll: 'c' } };
  const NO_NEXT = ['call', 'poll', 'arcade'] as const;
  const ALL_SMALL = { poll: 'small', next: 'small', arcade: 'small' };

  it('keeps every window small while the call lies across their columns', () => {
    expect(sizesOf({ ...FIRST_LAYOUT, sizes: { next: 'full' } })).toEqual(ALL_SMALL);
  });

  it('fills a column two windows share, the one beside the poll medium', () => {
    expect(sizesOf(moveCall(FIRST_LAYOUT, 'left'))).toEqual({ ...ALL_SMALL, next: 'medium' });
  });

  it('makes medium whichever of arcade.exe and next-up.ics the visitor made bigger, else arcade.exe', () => {
    expect(sizesOf(standing).arcade).toBe('medium');
    expect(sizesOf({ ...standing, sizes: { arcade: 'small', next: 'medium' } }).next).toBe('medium');
  });

  it('shows a window alone in a column at the size the visitor gave it', () => {
    const callAway: Layout = { call: 'top', spots: { arcade: 'b', poll: 'c', next: 'd' }, sizes: { arcade: 'full' } };
    expect(sizesOf(callAway, NO_CALL)).toEqual({ ...ALL_SMALL, arcade: 'full' });
  });

  it('makes the window beside the one put take the other size', () => {
    const nextBigger = place(standing, 'next', { spot: 'e', size: 'medium' });
    expect(nextBigger.sizes).toEqual({ next: 'medium', arcade: 'small' });
    expect(sizesOf(nextBigger).next).toBe('medium');
    expect(sizesOf(place(nextBigger, 'next', { spot: 'e', size: 'small' })).arcade).toBe('medium');
  });

  it('slides a window alone in a column along it to make room, and swaps one in a full column', () => {
    const alone: Layout = { call: 'left', spots: { arcade: 'b', next: 'c', poll: 'e' } };
    const slid = place(alone, 'next', { spot: 'b', size: 'small' }, NO_POLL);
    expect(slid.spots).toEqual({ arcade: 'e', next: 'b', poll: 'e' });
    expect(sizesOf(slid, NO_POLL)).toEqual({ ...ALL_SMALL, arcade: 'medium' });
    const swapped = place(standing, 'poll', { spot: 'b', size: 'small' });
    expect(swapped.spots).toEqual({ arcade: 'c', next: 'e', poll: 'b' });
  });

  it('takes the whole column for a full window when no other window is in it', () => {
    const alone: Layout = { call: 'left', spots: { arcade: 'b', next: 'c', poll: 'c' } };
    const full = place(alone, 'arcade', { spot: 'b', size: 'full' }, NO_POLL);
    expect(full.spots).toEqual(alone.spots);
    expect(sizesOf(full, NO_POLL).arcade).toBe('full');
  });

  it('comes out medium, not full, beside another window, which stays where it is', () => {
    const tried = place(standing, 'arcade', { spot: 'b', size: 'full' });
    expect(tried.spots).toEqual(standing.spots);
    expect(sizesOf(tried)).toEqual({ ...ALL_SMALL, arcade: 'medium' });
  });

  it('shrinks a full window to medium when the poll is put in its column', () => {
    const full: Layout = { call: 'left', spots: { arcade: 'b', next: 'd', poll: 'c' }, sizes: { arcade: 'full' } };
    const shared = place(full, 'poll', { spot: 'b', size: 'small' }, NO_NEXT);
    expect(shared.spots).toEqual({ arcade: 'e', next: 'd', poll: 'b' });
    expect(sizesOf(shared, NO_NEXT)).toEqual({ ...ALL_SMALL, arcade: 'medium' });
  });

  it('keeps the poll small, and any window where the call lies across', () => {
    const alone: Layout = { call: 'left', spots: { arcade: 'c', next: 'd', poll: 'b' } };
    expect(sizesOf(place(alone, 'poll', { spot: 'e', size: 'full' }), NO_NEXT).poll).toBe('small');
    expect(place(FIRST_LAYOUT, 'arcade', { spot: 'd', size: 'full' }).sizes).toEqual({ arcade: 'small' });
  });

  it('changes nothing for a window put where and how it already is', () => {
    const put = place(standing, 'next', { spot: 'e', size: 'small' });
    expect(put).not.toBe(standing);
    expect(place(put, 'next', { spot: 'e', size: 'small' })).toBe(put);
  });

  it('goes through a column’s places with the up and down keys, skipping any that change nothing', () => {
    const down = step(standing, 'arcade', 'down');
    expect(down.spots).toEqual({ arcade: 'e', next: 'b', poll: 'c' });
    expect(sizesOf(down).arcade).toBe('medium');
    const bottom = step(down, 'arcade', 'down');
    expect(sizesOf(bottom)).toEqual({ ...ALL_SMALL, next: 'medium' });
    expect(step(bottom, 'arcade', 'down')).toBe(bottom);
  });

  it('reads a stored size back, and turns down one that isn’t a size', () => {
    const sized = { ...standing, sizes: { next: 'full' } };
    expect(readLayout(sized)).toEqual(sized);
    expect(readLayout({ ...standing, sizes: { next: 'huge' } })).toBeNull();
  });
});

describe('aiming a dragged window', () => {
  const spots = new Map([
    ['a', box(100, 0, 200, 100)],
    ['b', box(400, 0, 100, 100)],
    ['c', box(0, 300, 50, 100)],
    ['d', box(100, 300, 200, 100)],
    ['e', box(400, 300, 100, 100)],
  ] as const);
  const standing: Layout = { call: 'left', spots: { arcade: 'b', next: 'e', poll: 'c' } };

  it('reads a column with room to grow as five bands for arcade.exe and next-up.ics', () => {
    const alone: Layout = { call: 'left', spots: { arcade: 'b', next: 'c', poll: 'c' } };
    const at = (y: number) => aimAt(alone, 'arcade', { x: 450, y }, spots, NO_POLL);
    expect(at(10)).toEqual({ spot: 'b', size: 'small' });
    expect(at(100)).toEqual({ spot: 'b', size: 'medium' });
    expect(at(200)).toEqual({ spot: 'b', size: 'full' });
    expect(at(300)).toEqual({ spot: 'e', size: 'medium' });
    expect(at(390)).toEqual({ spot: 'e', size: 'small' });
  });

  it('leaves full out, four bands, while another window is in the column', () => {
    const at = (y: number) => aimAt(standing, 'arcade', { x: 450, y }, spots);
    expect(at(90)).toEqual({ spot: 'b', size: 'small' });
    expect(at(190)).toEqual({ spot: 'b', size: 'medium' });
    expect(at(210)).toEqual({ spot: 'e', size: 'medium' });
    expect(at(310)).toEqual({ spot: 'e', size: 'small' });
  });

  it('reads it as a top half and a bottom half for the poll', () => {
    expect(aimAt(standing, 'poll', { x: 450, y: 150 }, spots)).toEqual({ spot: 'b', size: 'small' });
    expect(aimAt(standing, 'poll', { x: 450, y: 250 }, spots)).toEqual({ spot: 'e', size: 'small' });
  });

  it('aims at the open spot under the pointer anywhere else, and nowhere over the call', () => {
    expect(aimAt(standing, 'next', { x: 20, y: 350 }, spots)).toEqual({ spot: 'c', size: 'small' });
    expect(aimAt(standing, 'next', { x: 150, y: 50 }, spots)).toBeNull();
    expect(aimAt(FIRST_LAYOUT, 'next', { x: 450, y: 50 }, spots)).toBeNull();
    expect(aimAt(FIRST_LAYOUT, 'next', { x: 450, y: 350 }, spots)).toEqual({ spot: 'e', size: 'small' });
  });
});
