// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST_LAYOUT } from '../../src/lib/desktop-layout';
import { DESKTOP_KEY, FIRST_DESKTOP, readDesktop, writeDesktop } from '../../src/lib/desktop-save';
import { desktopStore, type Keeper } from '../../src/lib/desktop-store';
import {
  ALL_OPEN,
  GAME_EVENT,
  HOME_EVENT,
  type HomeChange,
  readGameStart,
  readHomeChange,
  readViewStart,
  VIEW_EVENT,
  readWindowChange,
  readWindowsChange,
  setHome,
  WINDOW_EVENT,
  WINDOWS_EVENT,
} from '../../src/lib/desktop-windows';
import { wireWindows } from '../../src/lib/window-stage';

beforeAll(() => {
  // jsdom has no dialogs that open: these stand in for the browser's, remembering how each was opened.
  HTMLDialogElement.prototype.show = function (this: HTMLDialogElement) {
    this.open = true;
    this.dataset.how = 'over the desktop';
  };
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
    this.dataset.how = 'modal';
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
});

let wide = true;
let wideChanged: () => void = () => undefined;
let kept = new Map<string, string>();
const keeper: Keeper = { read: (key) => kept.get(key) ?? null, write: (key, text) => kept.set(key, text) };

const PAGE = `
  <section id="desktop">
    <div data-layout>
      <button type="button" id="doodle-icon" data-open-window="doodle">doodle.exe</button>
      <button type="button" id="start" data-open-window="game" data-game="coco-hop">Press start</button>
      <button type="button" id="quit" data-close-window="game">Close game</button>
      <div id="call" data-home="call">
        <div data-drag-handle tabindex="0">crew-cam</div>
        <button type="button" data-home-close>Close</button>
        <button type="button" data-home-minimize>Minimize</button>
      </div>
      <div id="poll" data-home="poll"><div data-drag-handle tabindex="0">poll</div></div>
    </div>
    <nav>
      <button type="button" data-dock-item="call" data-open-home="call" hidden>crew-cam</button>
      <button type="button" data-dock-item="poll" data-open-home="poll" hidden>poll</button>
      <button type="button" data-dock-item="game" data-open-window="game" hidden>game</button>
      <button type="button" data-dock-item="doodle" data-open-window="doodle" hidden>doodle.exe</button>
      <button type="button" data-dock-item="photos" data-open-window="photos" hidden>Photos</button>
      <span data-dock-apps-end hidden></span>
      <button type="button" data-dock-item="bin" data-open-window="bin">Recycle Bin</button>
    </nav>
    <dialog data-window="game">
      <div data-window-frame>
        <button type="button" data-window-close>Close</button>
        <button type="button" data-window-minimize>Minimize</button>
      </div>
    </dialog>
    <dialog data-window="doodle">
      <div data-window-frame>
        <button type="button" data-window-close>Close</button>
        <button type="button" data-window-minimize>Minimize</button>
      </div>
    </dialog>
    <dialog data-window="bin">
      <div data-window-frame>
        <button type="button" id="tile" data-open-window="photos" data-view-folder="bin" data-view-file="1">
          chips.png
        </button>
      </div>
    </dialog>
    <dialog data-window="photos">
      <div data-window-frame>
        <button type="button" data-window-close>Close</button>
        <button type="button" data-window-minimize>Minimize</button>
      </div>
    </dialog>
  </section>`;

function wire() {
  document.body.innerHTML = PAGE;
  wireWindows(element('#desktop'), {
    wide: () => wide,
    onWideChange: (listener) => {
      wideChanged = listener;
    },
    store: desktopStore(keeper),
    // No motion, as with reduced motion: every move ends straight away.
    motion: () => null,
  });
}

beforeEach(() => {
  wide = true;
  kept = new Map();
  wire();
});

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`The test page has no ${selector}.`);
  return found;
}

const windowOf = (id: string) => element<HTMLDialogElement>(`dialog[data-window="${id}"]`);
const dockItem = (id: string) => element(`[data-dock-item="${id}"]`);
const click = (selector: string) => element(selector).click();
const press = (id: string, dot: 'close' | 'minimize') =>
  windowOf(id).querySelector<HTMLElement>(`[data-window-${dot}]`)?.click();
/** Lets a window's move out finish: it closes once the move ends, even when there is nothing to animate. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const saved = () => readDesktop(kept.get(DESKTOP_KEY) ?? null);

/** Everything `event` was sent with on `target` while `act` ran. */
function heard<T>(target: EventTarget, name: string, read: (event: Event) => T | null, act: () => void): T[] {
  const details: T[] = [];
  const listener = (event: Event) => {
    const detail = read(event);
    if (detail) details.push(detail);
  };
  target.addEventListener(name, listener);
  act();
  target.removeEventListener(name, listener);
  return details;
}

describe('the windows opened from an icon', () => {
  it('opens over the dimmed desktop side by side, which the keyboard can’t reach behind it', () => {
    click('#doodle-icon');
    expect(windowOf('doodle').open).toBe(true);
    expect(windowOf('doodle').dataset.how).toBe('over the desktop');
    expect(element('[data-layout]').inert).toBe(true);
    expect(element('#doodle-icon').hasAttribute('data-open')).toBe(true);
  });

  it('covers the screen as a modal when stacked', () => {
    wide = false;
    click('#doodle-icon');
    expect(windowOf('doodle').dataset.how).toBe('modal');
    expect(element('[data-layout]').inert).toBe(false);
  });

  it('tells a window when it shows, hides and stops', async () => {
    const doodle = windowOf('doodle');
    const said = heard(doodle, WINDOW_EVENT, readWindowChange, () => {
      click('#doodle-icon');
      press('doodle', 'minimize');
      click('#doodle-icon');
      press('doodle', 'close');
    });
    expect(said).toEqual([
      { shown: true, running: true },
      { shown: false, running: true },
      { shown: true, running: true },
      { shown: false, running: false },
    ]);
    await settle();
    expect(doodle.open).toBe(false);
    expect(element('[data-layout]').inert).toBe(false);
    expect(element('#doodle-icon').hasAttribute('data-open')).toBe(false);
  });

  it('puts a minimized window in the dock with its dot, and brings it back from there', async () => {
    click('#doodle-icon');
    press('doodle', 'minimize');
    await settle();
    expect(windowOf('doodle').open).toBe(false);
    expect(dockItem('doodle').hidden).toBe(false);
    expect(dockItem('doodle').hasAttribute('data-running')).toBe(true);
    expect(element('[data-dock-apps-end]').hidden).toBe(false);
    dockItem('doodle').click();
    expect(windowOf('doodle').open).toBe(true);
    // The dock button stays while the window runs; the icon on the desktop is the one selected.
    expect(dockItem('doodle').hasAttribute('data-open')).toBe(false);
    expect(element('#doodle-icon').hasAttribute('data-open')).toBe(true);
  });

  it('minimizes the window on screen from its dock button, and opens it again on the next press', async () => {
    click('#doodle-icon');
    dockItem('doodle').click();
    await settle();
    expect(windowOf('doodle').open).toBe(false);
    expect(dockItem('doodle').hasAttribute('data-running')).toBe(true);
    expect(document.activeElement).toBe(dockItem('doodle'));
    dockItem('doodle').click();
    expect(windowOf('doodle').open).toBe(true);
  });

  it('opens a minimized window from the dock while another is on screen, instead of minimizing either', () => {
    click('#doodle-icon');
    press('doodle', 'minimize');
    dockItem('bin').click();
    dockItem('doodle').click();
    expect(windowOf('doodle').open).toBe(true);
    expect(windowOf('bin').open).toBe(false);
  });

  it('takes a closed window out of the dock, but always keeps the Recycle Bin there', () => {
    click('#doodle-icon');
    press('doodle', 'close');
    expect(dockItem('doodle').hidden).toBe(true);
    expect(element('[data-dock-apps-end]').hidden).toBe(true);
    expect(dockItem('bin').hidden).toBe(false);
    expect(dockItem('bin').hasAttribute('data-running')).toBe(false);
    dockItem('bin').click();
    expect(dockItem('bin').hasAttribute('data-running')).toBe(true);
  });

  it('lets what wraps a window hear it open too', () => {
    const said = heard(element('#desktop'), WINDOW_EVENT, readWindowChange, () => click('#doodle-icon'));
    expect(said).toEqual([{ shown: true, running: true }]);
  });

  it('minimizes doodle.exe when the game opens over it, and gives focus back when one hides', async () => {
    click('#doodle-icon');
    click('#start');
    await settle();
    expect(windowOf('doodle').open).toBe(false);
    expect(windowOf('game').open).toBe(true);
    // The drawing waits in the dock, but only the window on screen has its icon selected.
    expect(element('#doodle-icon').hasAttribute('data-open')).toBe(false);
    expect(element('#start').hasAttribute('data-open')).toBe(true);
    press('game', 'close');
    expect(document.activeElement).toBe(element('#start'));
  });

  it('keeps the game in the dock when its window is minimized or doodle.exe opens over it, until it closes', () => {
    const games = heard(element('#desktop'), WINDOWS_EVENT, readWindowsChange, () => {
      click('#start');
      press('game', 'minimize');
      click('#start');
      click('#doodle-icon');
      press('doodle', 'close');
      click('#start');
      press('game', 'close');
    });
    expect(games.map((change) => change.game)).toEqual([
      'coco-hop',
      'coco-hop',
      'coco-hop',
      'coco-hop',
      'coco-hop',
      'coco-hop',
      null,
    ]);
    expect(element('#start').hasAttribute('data-open')).toBe(false);
  });

  it('opens a file in Photos over its folder, which stays open behind it, out of reach', () => {
    dockItem('bin').click();
    const views = heard(windowOf('photos'), VIEW_EVENT, readViewStart, () => click('#tile'));
    expect(views).toEqual([{ folder: 'bin', file: 1 }]);
    expect(windowOf('photos').open).toBe(true);
    expect(windowOf('bin').open).toBe(true);
    expect(windowOf('bin').inert).toBe(true);
    expect(dockItem('bin').hasAttribute('data-running')).toBe(true);
  });

  it('brings the folder back to the front when the file is minimized or closed, with focus on its file', async () => {
    dockItem('bin').click();
    click('#tile');
    press('photos', 'minimize');
    await settle();
    expect(windowOf('photos').open).toBe(false);
    expect(windowOf('bin').open).toBe(true);
    expect(windowOf('bin').inert).toBe(false);
    expect(document.activeElement).toBe(element('#tile'));
    expect(dockItem('photos').hidden).toBe(false);

    // Back from the dock, Photos keeps the file it had and opens over the folder again.
    const views = heard(windowOf('photos'), VIEW_EVENT, readViewStart, () => dockItem('photos').click());
    expect(views).toEqual([]);
    expect(windowOf('bin').inert).toBe(true);
    press('photos', 'close');
    await settle();
    expect(windowOf('bin').open).toBe(true);
    expect(dockItem('photos').hidden).toBe(true);
  });

  it('starts a new run each time a game opens', () => {
    const starts = heard(windowOf('game'), GAME_EVENT, readGameStart, () => {
      click('#start');
      element('#start').dataset.game = 'krill-crossing';
      click('#start');
    });
    expect(starts).toEqual([{ game: 'coco-hop' }, { game: 'krill-crossing' }]);
    // Its button in the dock shows the cartridge being played.
    expect(dockItem('game').dataset.game).toBe('krill-crossing');
  });

  it('brings a minimized game back from the dock as it was, without starting a new run', () => {
    click('#start');
    press('game', 'minimize');
    const starts = heard(windowOf('game'), GAME_EVENT, readGameStart, () => dockItem('game').click());
    expect(starts).toEqual([]);
    expect(windowOf('game').open).toBe(true);
  });

  it('closes on Escape, over the desktop or as a modal', async () => {
    click('#doodle-icon');
    windowOf('doodle').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    expect(windowOf('doodle').open).toBe(false);

    wide = false;
    click('#doodle-icon');
    const cancel = new Event('cancel', { cancelable: true });
    windowOf('doodle').dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    await settle();
    expect(windowOf('doodle').open).toBe(false);
  });

  it('minimizes on a click on the dimmed desktop, and closes on a tap round a modal', async () => {
    /** A press that starts on `down` and lets go on `up`, as the browser sends it. */
    const tap = (down: Element, up: Element = down) => {
      down.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      up.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    };
    const doodle = windowOf('doodle');
    const frame = element('dialog[data-window="doodle"] [data-window-frame]');

    click('#doodle-icon');
    tap(frame);
    // A drag from inside the window that ends outside it, like a stroke on the canvas.
    tap(frame, doodle);
    await settle();
    expect(doodle.open).toBe(true);
    tap(doodle);
    await settle();
    expect(doodle.open).toBe(false);
    expect(dockItem('doodle').hasAttribute('data-running')).toBe(true);

    wide = false;
    click('#doodle-icon');
    tap(doodle);
    await settle();
    expect(doodle.open).toBe(false);
    expect(dockItem('doodle').hidden).toBe(true);
  });

  it('hands a tap round a modal on to the dock button under it, so its window minimizes instead of closing', async () => {
    wide = false;
    const doodle = windowOf('doodle');
    // The dock floats under the modal: doodle.exe's button is at (100, 700) to (150, 760) on the screen.
    dockItem('doodle').getBoundingClientRect = () => DOMRect.fromRect({ x: 100, y: 700, width: 50, height: 60 });
    const tapAt = (x: number, y: number) => {
      doodle.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      doodle.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
    };

    click('#doodle-icon');
    tapAt(120, 730);
    await settle();
    expect(doodle.open).toBe(false);
    expect(dockItem('doodle').hasAttribute('data-running')).toBe(true);

    // Anywhere else round the modal still closes it.
    click('#doodle-icon');
    tapAt(300, 300);
    await settle();
    expect(doodle.open).toBe(false);
    expect(dockItem('doodle').hidden).toBe(true);
  });

  it('closes a window from a button that says to, like Close game', () => {
    click('#start');
    click('#quit');
    expect(saved().windows.shown).toBeNull();
    expect(document.activeElement).toBe(element('#quit'));
  });

  it('reopens the window the other way when the desktop goes from side by side to stacked', () => {
    click('#doodle-icon');
    wide = false;
    wideChanged();
    expect(windowOf('doodle').dataset.how).toBe('modal');
    expect(element('[data-layout]').inert).toBe(false);
  });
});

describe('the home windows', () => {
  it('sends a window into the dock from its close or minimize dot', async () => {
    click('#call [data-home-minimize]');
    await settle();
    expect(element('#call').hasAttribute('data-away')).toBe(true);
    expect(dockItem('call').hidden).toBe(false);
    expect(dockItem('call').hasAttribute('data-running')).toBe(true);
    expect(document.activeElement).toBe(dockItem('call'));

    click('#call [data-home-close]');
    expect(dockItem('call').hidden).toBe(false);
    expect(dockItem('call').hasAttribute('data-running')).toBe(false);
    expect(saved().home.call).toBe('closed');
  });

  it('brings a window back into its spot from the dock, focusing its title bar', async () => {
    click('#call [data-home-close]');
    await settle();
    dockItem('call').click();
    expect(element('#call').hasAttribute('data-away')).toBe(false);
    expect(dockItem('call').hidden).toBe(true);
    expect(element('[data-dock-apps-end]').hidden).toBe(true);
    expect(document.activeElement).toBe(element('#call [data-drag-handle]'));
    expect(saved().home.call).toBe('open');
  });

  it('tells the layout once a window has gone into the dock, and as it comes back, so the others can move', async () => {
    const changes: HomeChange[] = [];
    element('[data-layout]').addEventListener(HOME_EVENT, (event) => {
      const change = readHomeChange(event);
      if (change) changes.push(change);
    });
    click('#call [data-home-minimize]');
    // Not while it shrinks into the dock: the others take its spot once it has gone.
    expect(changes).toEqual([]);
    await settle();
    expect(changes).toEqual([{ id: 'call', open: false }]);
    dockItem('call').click();
    expect(changes).toEqual([
      { id: 'call', open: false },
      { id: 'call', open: true },
    ]);
  });

  it('hands focus on without scrolling the page, which would knock the smooth scrolling off', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    click('#call [data-home-close]');
    await settle();
    dockItem('call').click();
    click('#doodle-icon');
    press('doodle', 'minimize');
    expect(focus.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(focus.mock.calls.every(([options]) => options?.preventScroll === true)).toBe(true);
    focus.mockRestore();
  });
});

describe('coming back to the desktop', () => {
  it('sets it out as it was left: windows in the dock stay there, and the one showing opens again', () => {
    kept.set(
      DESKTOP_KEY,
      writeDesktop({
        layout: FIRST_LAYOUT,
        home: setHome(ALL_OPEN, 'poll', 'minimized'),
        windows: { shown: 'bin', under: null, minimized: ['doodle'] },
      }),
    );
    wire();
    expect(element('#poll').hasAttribute('data-away')).toBe(true);
    expect(element('#call').hasAttribute('data-away')).toBe(false);
    expect(dockItem('poll').hidden).toBe(false);
    expect(dockItem('doodle').hidden).toBe(false);
    expect(windowOf('bin').open).toBe(true);
    expect(windowOf('doodle').open).toBe(false);
  });

  it('keeps a window left showing minimized on a phone, rather than covering the page as it loads', () => {
    const windows = { shown: 'doodle', under: null, minimized: [] } as const;
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, windows }));
    wide = false;
    wire();
    expect(windowOf('doodle').open).toBe(false);
    expect(saved().windows).toEqual({ shown: null, under: null, minimized: ['doodle'] });
  });
});
