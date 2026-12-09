import { describe, expect, it } from 'vitest';
import {
  ALL_OPEN,
  closeWindow,
  inDock,
  isRunning,
  minimizeWindow,
  NO_WINDOWS,
  openWindow,
  setHome,
  type WindowState,
} from '../../src/lib/desktop-windows';

describe('the desktop windows', () => {
  it('shows a window when it opens', () => {
    expect(openWindow(NO_WINDOWS, 'game')).toEqual({ shown: 'game', under: null, minimized: [] });
  });

  it('minimizes the window showing when another opens over it', () => {
    const both = openWindow(openWindow(NO_WINDOWS, 'doodle'), 'game');
    expect(both).toEqual({ shown: 'game', under: null, minimized: ['doodle'] });
    expect(openWindow(both, 'doodle')).toEqual({ shown: 'doodle', under: null, minimized: ['game'] });
  });

  it('keeps the game minimized when another window opens over it, to carry on with', () => {
    const over = openWindow(openWindow(NO_WINDOWS, 'game'), 'doodle');
    expect(over).toEqual({ shown: 'doodle', under: null, minimized: ['game'] });
    expect(isRunning(over, 'game')).toBe(true);
  });

  it('keeps a folder minimized behind the window opened over it, to come back to', () => {
    const over = openWindow(openWindow(NO_WINDOWS, 'drafts'), 'bin');
    expect(over).toEqual({ shown: 'bin', under: null, minimized: ['drafts'] });
    expect(isRunning(over, 'drafts')).toBe(true);
  });

  it('keeps a window as it is when it opens again while showing', () => {
    const shown: WindowState = { shown: 'doodle', under: null, minimized: [] };
    expect(openWindow(shown, 'doodle')).toEqual(shown);
  });

  it('minimizes only the window showing, which keeps running', () => {
    const minimized = minimizeWindow(openWindow(NO_WINDOWS, 'doodle'), 'doodle');
    expect(minimized).toEqual({ shown: null, under: null, minimized: ['doodle'] });
    expect(isRunning(minimized, 'doodle')).toBe(true);
    expect(minimizeWindow(minimized, 'game')).toBe(minimized);
  });

  it('keeps the game running in the dock when its window is minimized', () => {
    const minimized = minimizeWindow(openWindow(NO_WINDOWS, 'game'), 'game');
    expect(minimized).toEqual({ shown: null, under: null, minimized: ['game'] });
    expect(isRunning(minimized, 'game')).toBe(true);
  });

  it('ends a window on close, showing or minimized', () => {
    const both: WindowState = { shown: 'game', under: null, minimized: ['doodle'] };
    expect(closeWindow(both, 'game')).toEqual({ shown: null, under: null, minimized: ['doodle'] });
    const closed = closeWindow(both, 'doodle');
    expect(closed).toEqual({ shown: 'game', under: null, minimized: [] });
    expect(isRunning(closed, 'doodle')).toBe(false);
  });
});

describe('a file open over its folder', () => {
  const drafts = openWindow(NO_WINDOWS, 'drafts');

  it('opens a viewer over the folder, which stays open behind it', () => {
    const over = openWindow(drafts, 'photos');
    expect(over).toEqual({ shown: 'photos', under: 'drafts', minimized: [] });
    expect(isRunning(over, 'drafts')).toBe(true);
  });

  it('brings the folder back to the front when the viewer is minimized or closed', () => {
    const over = openWindow(drafts, 'slides');
    expect(minimizeWindow(over, 'slides')).toEqual({ shown: 'drafts', under: null, minimized: ['slides'] });
    expect(closeWindow(over, 'slides')).toEqual({ shown: 'drafts', under: null, minimized: [] });
  });

  it('hands the folder over when the other viewer opens over this one', () => {
    const swapped = openWindow(openWindow(drafts, 'slides'), 'photos');
    expect(swapped).toEqual({ shown: 'photos', under: 'drafts', minimized: ['slides'] });
  });

  it('minimizes both the viewer and its folder when another window opens over them', () => {
    const doodle = openWindow(openWindow(drafts, 'photos'), 'doodle');
    expect(doodle).toEqual({ shown: 'doodle', under: null, minimized: ['photos', 'drafts'] });
  });

  it('opens a viewer from the dock on its own when no folder is showing', () => {
    expect(openWindow(NO_WINDOWS, 'photos')).toEqual({ shown: 'photos', under: null, minimized: [] });
  });

  it('lets go of the folder behind a viewer once the folder closes', () => {
    const over = openWindow(drafts, 'photos');
    expect(closeWindow(over, 'drafts')).toEqual({ shown: 'photos', under: null, minimized: [] });
  });
});

describe('the home windows', () => {
  it('starts with every home window open, none in the dock', () => {
    expect(inDock(ALL_OPEN)).toEqual([]);
  });

  it('puts a minimized or closed home window in the dock, and takes it out once open again', () => {
    const away = setHome(setHome(ALL_OPEN, 'poll', 'minimized'), 'call', 'closed');
    expect(inDock(away)).toEqual(['call', 'poll']);
    expect(inDock(setHome(away, 'poll', 'open'))).toEqual(['call']);
  });

  it('keeps the same state when a window is set to the mode it is in', () => {
    expect(setHome(ALL_OPEN, 'next', 'open')).toBe(ALL_OPEN);
  });
});
