import { describe, expect, it } from 'vitest';
import { FIRST_LAYOUT, moveCall } from '../../src/lib/desktop-layout';
import { FIRST_DESKTOP, readDesktop, type SavedDesktop, writeDesktop } from '../../src/lib/desktop-save';
import { desktopStore, type Keeper } from '../../src/lib/desktop-store';
import { ALL_OPEN, setHome } from '../../src/lib/desktop-windows';

const moved: SavedDesktop = {
  layout: moveCall(FIRST_LAYOUT, 'bottom'),
  home: setHome(ALL_OPEN, 'poll', 'minimized'),
  windows: { shown: 'drafts', under: null, minimized: ['doodle'] },
};

describe('keeping the desktop on the device', () => {
  it('reads back the desktop as it was kept', () => {
    expect(readDesktop(writeDesktop(moved))).toEqual(moved);
  });

  it('never keeps a game, which ends whenever its window leaves the screen', () => {
    const windows = { shown: 'game', under: null, minimized: ['drafts', 'game'] } as const;
    const playing: SavedDesktop = { ...moved, windows };
    expect(readDesktop(writeDesktop(playing)).windows).toEqual({ shown: null, under: null, minimized: ['drafts'] });
  });

  it('keeps the folder a file was open over, but not Photos or Slides, which come back with no file', () => {
    const viewing: SavedDesktop = { ...moved, windows: { shown: 'photos', under: 'bin', minimized: ['slides'] } };
    expect(readDesktop(writeDesktop(viewing)).windows).toEqual({ shown: 'bin', under: null, minimized: [] });
  });

  it('reads back a desktop kept before files had windows of their own', () => {
    const before = JSON.stringify({ ...moved, windows: { shown: 'drafts', minimized: ['doodle'] } });
    expect(readDesktop(before).windows).toEqual({ shown: 'drafts', under: null, minimized: ['doodle'] });
  });

  it('starts as the desktop first looks with nothing kept, or something kept that isn’t a desktop', () => {
    expect(readDesktop(null)).toEqual(FIRST_DESKTOP);
    expect(readDesktop('not json')).toEqual(FIRST_DESKTOP);
    expect(readDesktop(JSON.stringify({ layout: FIRST_LAYOUT }))).toEqual(FIRST_DESKTOP);
    const twoInASpot = { ...moved, layout: { call: 'top', spots: { arcade: 'c', poll: 'c', next: 'e' } } };
    expect(readDesktop(JSON.stringify(twoInASpot))).toEqual(FIRST_DESKTOP);
  });

  it('keeps every change straight away, and starts from what was kept', () => {
    const kept = new Map<string, string>();
    const keeper: Keeper = { read: (key) => kept.get(key) ?? null, write: (key, text) => kept.set(key, text) };
    desktopStore(keeper).set(moved);
    expect(desktopStore(keeper).get()).toEqual(moved);
  });
});
