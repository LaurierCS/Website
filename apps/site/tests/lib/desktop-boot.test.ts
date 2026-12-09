// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BOOT_AT, BOOT_AT_NARROW, type BootDeps, fromDock, playBoot } from '../../src/lib/desktop-boot';

const MOTION = { base: 280, fast: 150, spring: 'ease', out: 'ease-out' };
const DEPS: BootDeps = { wide: true, motion: MOTION, onScreen: true };

type Played = { element: HTMLElement; keyframes: Keyframe[]; options: KeyframeAnimationOptions; finish: () => void };
let played: Played[] = [];

/** The hero as `DesktopHero.astro` lays it out, in the markup's order, starting up unless `booting` is false. */
function hero({ booting = true, away = [] as string[] } = {}): HTMLElement {
  const root = document.createElement('section');
  root.toggleAttribute('data-booting', booting);
  root.innerHTML = `
    <ul><li data-boot="icon"></li><li data-boot="icon"></li><li data-boot="icon"></li></ul>
    <div data-boot="note"></div>
    <div data-home="call"></div><div data-home="next"></div>
    <div data-home="poll"></div><div data-home="arcade"></div>
    <div data-dock-row></div>`;
  for (const id of away) root.querySelector(`[data-home="${id}"]`)?.toggleAttribute('data-away', true);
  // jsdom can't animate: each move is recorded instead.
  for (const element of root.querySelectorAll<HTMLElement>('*')) {
    element.animate = (keyframes, options) => {
      const finish = vi.fn();
      played.push({
        element,
        keyframes: Array.isArray(keyframes) ? keyframes : [],
        options: typeof options === 'object' ? options : {},
        finish,
      });
      return { finish, finished: new Promise(() => undefined) } as unknown as Animation;
    };
  }
  document.body.replaceChildren(root);
  return root;
}

/** Which part each recorded move was: a window by its name, or the dock, an icon or the note. */
const nameOf = (element: HTMLElement) =>
  element.dataset.home ?? element.dataset.boot ?? (element.dataset.dockRow === '' ? 'dock' : '?');
const names = () => played.map(({ element }) => nameOf(element));

beforeEach(() => {
  played = [];
});

describe('the desktop starting up', () => {
  it('brings up the dock, then the windows (the call first), then the icons and the note', () => {
    const root = hero();
    playBoot(root, DEPS);
    expect(names()).toEqual(['dock', 'call', 'poll', 'next', 'arcade', 'icon', 'icon', 'icon', 'note']);
    const delays = played.map(({ options }) => options.delay ?? 0);
    expect(delays.slice(1, 5)).toEqual([0, 1, 2, 3].map((order) => BOOT_AT.window + order * BOOT_AT.windowGap));
    expect(delays[5]).toBe(BOOT_AT.icon);
    expect(delays.at(-1)).toBe(BOOT_AT.note);
  });

  it('holds every part at its first frame until its turn, then shows the desktop', () => {
    const root = hero();
    playBoot(root, DEPS);
    for (const { options } of played) expect(options.fill).toBe('backwards');
    expect(root.hasAttribute('data-booting')).toBe(false);
  });

  it('brings up the icons before the windows under them, narrower', () => {
    playBoot(hero(), { ...DEPS, wide: false });
    const delayOf = (name: string) => played[names().indexOf(name)]?.options.delay;
    expect(delayOf('icon')).toBe(BOOT_AT_NARROW.icon);
    expect(delayOf('call')).toBe(BOOT_AT_NARROW.window);
  });

  it('settles within a second, side by side and narrower', () => {
    for (const wide of [true, false]) {
      played = [];
      playBoot(hero(), { ...DEPS, wide });
      for (const { options } of played) {
        expect((options.delay ?? 0) + Number(options.duration)).toBeLessThanOrEqual(1000);
      }
    }
  });

  it('leaves a window kept in the dock where it is, side by side', () => {
    playBoot(hero({ away: ['poll'] }), DEPS);
    expect(names()).not.toContain('poll');
  });

  it('opens every window narrower, where none waits in the dock', () => {
    playBoot(hero({ away: ['poll'] }), { ...DEPS, wide: false });
    expect(names()).toContain('poll');
  });

  it('opens the windows out of the dock side by side, and has them rise into place narrower', () => {
    playBoot(hero(), DEPS);
    const call = played.find(({ element }) => element.dataset.home === 'call');
    // jsdom lays everything out at nothing, so the move from the dock is no move at all.
    expect(call?.keyframes[0]).toMatchObject({ translate: '0px 0px', scale: '1 1', opacity: 0 });
    played = [];
    playBoot(hero(), { ...DEPS, wide: false });
    const rising = played.find(({ element }) => element.dataset.home === 'call');
    expect(rising?.keyframes[0]).toMatchObject({ translate: '0px 16px', scale: '0.96 0.96', opacity: 0 });
  });

  it('finishes at once when the visitor scrolls, clicks or presses a key', () => {
    playBoot(hero(), DEPS);
    window.dispatchEvent(new Event('wheel'));
    for (const { finish } of played) expect(finish).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('keydown'));
    for (const { finish } of played) expect(finish).toHaveBeenCalledOnce();
  });

  it('just shows the desktop with reduced motion, or when the page opens away from the hero', () => {
    for (const deps of [{ ...DEPS, motion: null }, { ...DEPS, onScreen: false }]) {
      const root = hero();
      playBoot(root, deps);
      expect(played).toEqual([]);
      expect(root.hasAttribute('data-booting')).toBe(false);
    }
  });

  it('does nothing when the page isn’t starting up with it', () => {
    playBoot(hero({ booting: false }), DEPS);
    expect(played).toEqual([]);
  });
});

describe('where a window leaves the dock from', () => {
  it('is a dock button wide at the top middle of the dock, the window’s own shape', () => {
    const window = { left: 100, top: 50, width: 640, height: 320 };
    const dock = { left: 400, top: 800, width: 400, height: 90 };
    // 64 wide and 32 tall, centred on the dock's middle (600): from 568, 800.
    expect(fromDock(window, dock)).toEqual({ translate: '468px 750px', scale: '0.1 0.1' });
  });
});
