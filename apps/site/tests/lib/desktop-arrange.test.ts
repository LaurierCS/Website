// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  type Box,
  CALL_PLACES,
  type CallPlace,
  FIRST_LAYOUT,
  moveCall,
  type Spot,
  SPOTS,
} from '../../src/lib/desktop-layout';
import { DESKTOP_KEY, FIRST_DESKTOP, readDesktop, writeDesktop } from '../../src/lib/desktop-save';
import { type DesktopStore, desktopStore, type Keeper } from '../../src/lib/desktop-store';
import { wireArrange } from '../../src/lib/desktop-arrange';
import { ALL_OPEN, HOME_EVENT, type HomeChange, setHome } from '../../src/lib/desktop-windows';
import { oneOf } from '../../src/lib/dom';

// The five spots as the page would lay them out side by side: two on top beside the name, three along the bottom.
const SPOT_BOXES: Readonly<Record<Spot, Box>> = {
  a: { left: 400, top: 0, width: 400, height: 300 },
  b: { left: 800, top: 0, width: 300, height: 300 },
  c: { left: 0, top: 300, width: 400, height: 300 },
  d: { left: 400, top: 300, width: 400, height: 300 },
  e: { left: 800, top: 300, width: 300, height: 300 },
};

// The call standing on the left, with arcade.exe over next-up.ics beside it and the poll under the name.
const STANDING = { call: 'left', spots: { arcade: 'b', next: 'e', poll: 'c' } } as const;

let wide = true;
let wideChanged: () => void = () => undefined;
let resized: () => void = () => undefined;
let kept = new Map<string, string>();
let store: DesktopStore;
const keeper: Keeper = { read: (key) => kept.get(key) ?? null, write: (key, text) => kept.set(key, text) };

// The call across the top or bottom, or standing up on the left or right, over the spots it fills.
const CALL_BOXES: Readonly<Record<CallPlace, Box>> = {
  top: { left: 400, top: 0, width: 700, height: 300 },
  bottom: { left: 400, top: 300, width: 700, height: 300 },
  left: { left: 400, top: 0, width: 400, height: 600 },
  right: { left: 800, top: 0, width: 300, height: 600 },
};

/** jsdom lays nothing out, so each element reports the box its place has, moved by however far it is dragged. */
function lay(element: HTMLElement, boxOf: () => Box) {
  element.getBoundingClientRect = () => {
    const { left, top, width, height } = boxOf();
    const [x = '0', y = '0'] = element.style.translate.split(' ');
    const dx = Number.parseFloat(x) || 0;
    const dy = Number.parseFloat(y) || 0;
    return DOMRect.fromRect({ x: left + dx, y: top + dy, width, height });
  };
}

function wire() {
  document.body.innerHTML = `
    <div id="layout" data-layout>
      <div id="call" data-home="call"><div data-drag-handle>crew-cam <button type="button">Leave</button></div></div>
      <div id="poll" data-home="poll"><div data-drag-handle>poll</div></div>
      <div id="next" data-home="next"><div data-drag-handle>next-up.ics</div></div>
      <div id="arcade" data-home="arcade"><div data-drag-handle>arcade.exe</div></div>
      ${['a', 'b', 'c', 'd', 'e'].map((spot) => `<span data-spot-box="${spot}"></span>`).join('')}
      <div data-drop-outline hidden></div>
    </div>`;
  for (const marker of document.querySelectorAll<HTMLElement>('[data-spot-box]')) {
    lay(marker, () => SPOT_BOXES[oneOf(SPOTS, marker.dataset.spotBox ?? '')]);
  }
  for (const id of ['poll', 'next', 'arcade']) {
    const home = element(`#${id}`);
    lay(home, () => SPOT_BOXES[oneOf(SPOTS, home.dataset.spot ?? '')]);
  }
  const call = element('#call');
  lay(call, () => CALL_BOXES[oneOf(CALL_PLACES, call.dataset.place ?? '')]);
  store = desktopStore(keeper);
  const layoutElement = element('#layout');
  layoutElement.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 1100, height: 600 });
  wireArrange(layoutElement, {
    wide: () => wide,
    onWideChange: (listener) => {
      wideChanged = listener;
    },
    onResize: (listener) => {
      resized = listener;
    },
    store,
    motion: () => null,
  });
}

/** What `lib/window-stage.ts` does as a home window goes into the dock or comes back out of it. */
function dock(id: 'call' | 'poll' | 'next' | 'arcade', open: boolean) {
  store.set({ ...store.get(), home: setHome(store.get().home, id, open ? 'open' : 'minimized') });
  const change: HomeChange = { id, open };
  element('#layout').dispatchEvent(new CustomEvent(HOME_EVENT, { detail: change }));
}

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`The test page has no ${selector}.`);
  return found;
}

const handle = (id: string) => element(`#${id} [data-drag-handle]`);
const key = (id: string, name: string) =>
  handle(id).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const saved = () => readDesktop(kept.get(DESKTOP_KEY) ?? null);
/** A pointer event at (x, y), as the browser sends one; jsdom has no PointerEvent, and a mouse one stands in. */
const pointer = (target: Element, type: string, x: number, y: number) =>
  target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true, button: 0 }));

beforeEach(() => {
  wide = true;
  kept = new Map();
  wire();
});

describe('moving the home windows', () => {
  it('puts the windows where the desktop was left', () => {
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, layout: moveCall(FIRST_LAYOUT, 'left') }));
    wire();
    expect(element('#layout').dataset.call).toBe('left');
    expect(element('#call').dataset.place).toBe('left');
    expect(element('#poll').dataset.spot).toBe('b');
    // Measured as the page arrived, with the call still across the top.
    expect(element('#layout').style.getPropertyValue('--desk-height')).toBe('600px');
  });

  it('measures a standing desktop lying across, only side by side, and again each time it settles at a new width', () => {
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, layout: moveCall(FIRST_LAYOUT, 'right') }));
    wide = false;
    wire();
    const layout = element('#layout');
    // Narrower, the windows are one long column: that height would stretch the desktop later, so none is kept.
    let height = 1400;
    let callWhenMeasured: string | undefined;
    layout.getBoundingClientRect = () => {
      callWhenMeasured = layout.dataset.call;
      return DOMRect.fromRect({ x: 0, y: 0, width: 1100, height });
    };
    resized();
    expect(layout.style.getPropertyValue('--desk-height')).toBe('');
    wide = true;
    wideChanged();
    height = 700;
    resized();
    expect(layout.style.getPropertyValue('--desk-height')).toBe('700px');
    // Measured with the call laid across for the moment, then standing again as it was left.
    expect(callWhenMeasured).toBe('top');
    expect(layout.dataset.call).toBe('right');
    expect(element('#call').dataset.place).toBe('right');
    // Wider, the windows lying across are shorter: the kept height follows.
    height = 600;
    resized();
    expect(layout.style.getPropertyValue('--desk-height')).toBe('600px');
  });

  it('moves a window a spot at a time with the arrow keys on its title bar, and keeps where it went', () => {
    key('poll', 'ArrowLeft');
    expect(element('#poll').dataset.spot).toBe('c');
    expect(element('#arcade').dataset.spot).toBe('d');
    key('call', 'ArrowDown');
    expect(element('#call').dataset.place).toBe('bottom');
    expect(saved().layout).toEqual({ call: 'bottom', spots: { poll: 'c', arcade: 'a', next: 'b' } });
  });

  it('keeps the desktop as tall while the call stands up as it was lying across, so the dock stays put', () => {
    const layout = element('#layout');
    key('call', 'ArrowLeft');
    expect(layout.style.getPropertyValue('--desk-height')).toBe('600px');
    key('call', 'ArrowRight');
    expect(layout.style.getPropertyValue('--desk-height')).toBe('600px');
    key('call', 'ArrowUp');
    expect(layout.style.getPropertyValue('--desk-height')).toBe('');
  });

  it('makes the window beside the poll medium where the call stands, and none once it lies across again', () => {
    key('call', 'ArrowLeft');
    // The call took a and d: the poll moved up to b, over next-up.ics, which fills the rest of the column.
    const sized = [...document.querySelectorAll<HTMLElement>('[data-size]')].map((home) => home.dataset.home);
    expect(sized).toEqual(['next']);
    expect(element('#next').dataset.size).toBe('medium');
    key('call', 'ArrowUp');
    expect(document.querySelector('[data-size]')).toBeNull();
  });

  it('sizes arcade.exe by where the pointer drags it down a column with room to grow, and keeps it', () => {
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, layout: STANDING }));
    wire();
    expect(element('#arcade').dataset.size).toBe('medium');
    pointer(handle('arcade'), 'pointerdown', 900, 10);
    pointer(handle('arcade'), 'pointermove', 900, 20);
    // The column, b over e, is 600 tall: its bottom fifth puts arcade.exe small at the bottom.
    pointer(handle('arcade'), 'pointermove', 950, 550);
    expect(element('#arcade').dataset.spot).toBe('e');
    expect(element('#arcade').hasAttribute('data-size')).toBe(false);
    expect(element('#next').dataset.spot).toBe('b');
    expect(element('#next').dataset.size).toBe('medium');
    pointer(handle('arcade'), 'pointermove', 950, 400);
    expect(element('#arcade').dataset.size).toBe('medium');
    expect(element('#next').hasAttribute('data-size')).toBe(false);
    pointer(handle('arcade'), 'pointerup', 950, 400);
    expect(saved().layout.sizes).toEqual({ arcade: 'medium', next: 'small' });
  });

  it('undoes what a place the drag passed over did, as each is worked out from where the drag began', () => {
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, layout: STANDING }));
    wire();
    pointer(handle('arcade'), 'pointerdown', 900, 10);
    // Below the middle of the shared column, arcade.exe goes medium at the bottom and next-up.ics slides up.
    pointer(handle('arcade'), 'pointermove', 950, 320);
    expect(element('#arcade').dataset.spot).toBe('e');
    expect(element('#next').dataset.spot).toBe('b');
    pointer(handle('arcade'), 'pointermove', 950, 50);
    expect(element('#arcade').dataset.spot).toBe('b');
    expect(element('#next').dataset.spot).toBe('e');
    expect(element('#next').dataset.size).toBe('medium');
  });

  it('never makes a window full beside another one', () => {
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, layout: STANDING }));
    wire();
    for (let y = 20; y <= 580; y += 40) {
      if (y === 20) pointer(handle('arcade'), 'pointerdown', 900, 10);
      pointer(handle('arcade'), 'pointermove', 950, y);
      expect(document.querySelector('[data-size="full"]')).toBeNull();
    }
  });

  it('drops the poll at the top of a column by where the pointer is, the window there making room', () => {
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, layout: STANDING }));
    wire();
    pointer(handle('poll'), 'pointerdown', 200, 310);
    pointer(handle('poll'), 'pointermove', 210, 310);
    pointer(handle('poll'), 'pointermove', 950, 200);
    pointer(handle('poll'), 'pointerup', 950, 200);
    expect(saved().layout.spots).toEqual({ poll: 'b', arcade: 'c', next: 'e' });
    expect(element('#next').dataset.size).toBe('medium');
  });

  it('moves a window into the spot one in the dock left, and makes room for it when it comes back', () => {
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, home: setHome(ALL_OPEN, 'poll', 'minimized') }));
    wire();
    key('next', 'ArrowLeft');
    expect(element('#next').dataset.spot).toBe('d');
    dock('poll', true);
    expect(element('#poll').dataset.spot).toBe('d');
    expect(element('#next').dataset.spot).toBe('e');
    expect(saved().layout.spots).toEqual(FIRST_DESKTOP.layout.spots);
  });

  it('shows the window left alone in a column at its own size while the other is in the dock', () => {
    const layout = { ...STANDING, sizes: { next: 'full', arcade: 'small' } } as const;
    kept.set(DESKTOP_KEY, writeDesktop({ ...FIRST_DESKTOP, layout }));
    wire();
    expect(element('#next').dataset.size).toBe('medium');
    dock('arcade', false);
    expect(element('#next').dataset.size).toBe('full');
    dock('arcade', true);
    expect(element('#arcade').dataset.spot).toBe('b');
    expect(element('#next').dataset.size).toBe('medium');
  });

  it('leaves the windows where they are stacked, where the title bars can’t be reached by Tab', () => {
    wide = false;
    wideChanged();
    expect(handle('poll').tabIndex).toBe(-1);
    key('poll', 'ArrowLeft');
    expect(element('#poll').dataset.spot).toBe('d');
    wide = true;
    wideChanged();
    expect(handle('poll').tabIndex).toBe(0);
  });

  it('drags a window by its title bar, outlining where it will land and swapping with the window there', () => {
    const poll = element('#poll');
    const outline = element('[data-drop-outline]');
    pointer(handle('poll'), 'pointerdown', 600, 310);
    // A press that barely moves is still a click.
    pointer(handle('poll'), 'pointermove', 602, 311);
    expect(poll.hasAttribute('data-dragging')).toBe(false);

    pointer(handle('poll'), 'pointermove', 200, 310);
    expect(poll.hasAttribute('data-dragging')).toBe(true);
    expect(poll.dataset.spot).toBe('c');
    expect(element('#arcade').dataset.spot).toBe('d');
    expect(outline.hidden).toBe(false);
    expect([outline.style.left, outline.style.top]).toEqual(['0px', '300px']);

    pointer(handle('poll'), 'pointerup', 200, 310);
    expect(poll.hasAttribute('data-dragging')).toBe(false);
    expect(poll.style.translate).toBe('');
    expect(outline.hidden).toBe(true);
    expect(saved().layout.spots.poll).toBe('c');
  });

  it('leaves the other windows be while a slow drag stays over its own spot', () => {
    pointer(handle('poll'), 'pointerdown', 600, 310);
    for (let x = 590; x >= 460; x -= 10) pointer(handle('poll'), 'pointermove', x, 310);
    expect(element('#poll').hasAttribute('data-dragging')).toBe(true);
    expect(element('#poll').dataset.spot).toBe('d');
    expect(element('#arcade').dataset.spot).toBe('c');
  });

  it('moves the call by the arm of the plus sign its middle is dragged into, and holds it near the middle', () => {
    const call = element('#call');
    pointer(handle('call'), 'pointerdown', 750, 10);
    // A little way left the call's middle is still in the top arm.
    pointer(handle('call'), 'pointermove', 650, 10);
    expect(call.dataset.place).toBe('top');
    pointer(handle('call'), 'pointermove', 500, 10);
    expect(call.dataset.place).toBe('left');
    // Standing up made it taller, but its middle moves only with the pointer, so it doesn't flip straight back.
    pointer(handle('call'), 'pointermove', 510, 10);
    expect(call.dataset.place).toBe('left');
    pointer(handle('call'), 'pointermove', 750, 360);
    expect(call.dataset.place).toBe('bottom');
    pointer(handle('call'), 'pointerup', 750, 360);
    expect(saved().layout.call).toBe('bottom');
  });

  it('doesn’t pick a window up from a button on its title bar', () => {
    const leave = element('#call [data-drag-handle] button');
    pointer(leave, 'pointerdown', 500, 10);
    pointer(handle('call'), 'pointermove', 500, 500);
    expect(element('#call').hasAttribute('data-dragging')).toBe(false);
  });
});
