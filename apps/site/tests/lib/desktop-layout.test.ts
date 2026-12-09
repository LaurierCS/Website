import { describe, expect, it } from 'vitest';
import {
  around,
  callZone,
  FIRST_LAYOUT,
  inside,
  type Layout,
  moveCall,
  moveSmall,
  openSpots,
  readLayout,
  step,
  tallWindow,
} from '../../src/lib/desktop-layout';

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

  it('grows no window while the call lies across', () => {
    expect(tallWindow(FIRST_LAYOUT)).toBeNull();
    expect(tallWindow(moveCall(FIRST_LAYOUT, 'bottom'))).toBeNull();
  });

  it('grows arcade.exe beside a standing call before next-up.ics, and never the poll', () => {
    expect(tallWindow({ call: 'left', spots: { arcade: 'b', next: 'e', poll: 'c' } })).toBe('arcade');
    expect(tallWindow({ call: 'left', spots: { poll: 'b', arcade: 'e', next: 'c' } })).toBe('arcade');
    expect(tallWindow({ call: 'right', spots: { next: 'a', poll: 'd', arcade: 'c' } })).toBe('next');
    expect(tallWindow({ call: 'right', spots: { poll: 'a', next: 'd', arcade: 'c' } })).toBe('next');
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
});
