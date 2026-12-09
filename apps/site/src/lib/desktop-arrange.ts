/**
 * Moving the desktop's home windows around in the browser, side by side. A window's title bar
 * (`data-drag-handle`) picks it up: it lifts and follows the pointer, the spot it would land in shows as a dashed
 * outline (`data-drop-outline`), and the other windows slide out of its way once the pointer is over somewhere new:
 * a spot, or in a column with room to grow, a band that also picks the window's size. The call reads the desktop
 * as a plus sign instead: dragged into a side arm it stands up there, into the top or bottom arm it lies across.
 * Both are measured against where everything was when the drag began, so windows moving under a slow drag never
 * swap it back and forth. Let go, it settles into its spot. The arrow keys on a focused title bar move it too, with
 * the same slide.
 *
 * A window in the dock leaves its spot free to move into. When it comes back (`HOME_EVENT`, from
 * `lib/window-stage.ts`), the windows in its way slide aside.
 *
 * Where everything goes is `lib/desktop-layout.ts`. On the page, the layout (`data-layout`) carries where the call
 * is (`data-call`) and each window where it sits (`data-spot`, the call's `data-place`), with `data-size` on a
 * window bigger than small; the CSS places them. The spots' boxes are read from empty markers in each one
 * (`data-spot-box`).
 */
import {
  aimAt,
  around,
  type Box,
  bringBack,
  type CallPlace,
  callZone,
  type Direction,
  HOME_WINDOWS,
  type HomeWindow,
  type Layout,
  middle,
  moveCall,
  place,
  type Point,
  sameLayout,
  SMALL_WINDOWS,
  sizesOf,
  type Spot,
  SPOTS,
  step,
} from './desktop-layout';
import type { DesktopStore } from './desktop-store';
import { HOME_EVENT, onTheDesktop, readHomeChange } from './desktop-windows';
import { oneOf } from './dom';
import { flight } from './window-motion';
import { boxOf, type Motion, play } from './window-play';

export type ArrangeDeps = Readonly<{
  /** Moving windows is for side by side only; stacked, the windows keep to one column. */
  wide: () => boolean;
  onWideChange: (listener: () => void) => void;
  /** Runs `listener` once the desktop has settled at a new width, its windows' insides resized too. */
  onResize: (listener: () => void) => void;
  store: DesktopStore;
  motion: () => Motion;
}>;

// How far the pointer moves before a press on a title bar becomes a drag, so a click stays a click.
const DRAG_AFTER = 4;

const ARROWS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

type Drag = {
  id: HomeWindow;
  element: HTMLElement;
  pointer: number;
  /** Where the pointer was pressed, and how far from the window's top left corner. */
  start: Point;
  grab: Point;
  moving: boolean;
  /**
   * Set as the window lifts: its middle then, the room the windows fill, each spot's box and the layout, all as they
   * were. Every place the drag passes over is worked out from that layout, so passing one undoes nothing.
   */
  lifted: Readonly<{ centre: Point; room: Box; spots: ReadonlyMap<Spot, Box>; layout: Layout }> | null;
};

export function wireArrange(layoutElement: HTMLElement, deps: ArrangeDeps): void {
  const windows = new Map<HomeWindow, HTMLElement>(
    [...layoutElement.querySelectorAll<HTMLElement>('[data-home]')].map((element) => [
      oneOf(HOME_WINDOWS, element.dataset.home ?? ''),
      element,
    ]),
  );
  const spotBoxes = new Map<Spot, HTMLElement>(
    [...layoutElement.querySelectorAll<HTMLElement>('[data-spot-box]')].map((element) => [
      oneOf(SPOTS, element.dataset.spotBox ?? ''),
      element,
    ]),
  );
  const outline = layoutElement.querySelector<HTMLElement>('[data-drop-outline]');
  let drag: Drag | null = null;

  const layout = () => deps.store.get().layout;
  const onDesktop = () => onTheDesktop(deps.store.get().home);

  /** Puts `next` on the page: the CSS reads these attributes to place each window. */
  function render(next: Layout) {
    layoutElement.dataset.call = next.call;
    windows.get('call')?.setAttribute('data-place', next.call);
    const sizes = sizesOf(next, onDesktop());
    for (const id of SMALL_WINDOWS) {
      const element = windows.get(id);
      element?.setAttribute('data-spot', next.spots[id]);
      if (sizes[id] === 'small') element?.removeAttribute('data-size');
      else element?.setAttribute('data-size', sizes[id]);
    }
  }

  /**
   * Standing up, the call takes no height of its own, so the desktop would come out a little shorter and the dock
   * under it would jump. It keeps the height it has with the call lying across (`--desk-height`), measured with the
   * call laid across for a moment if it is standing (nothing paints in between). Only side by side: narrower, the
   * windows are one long column, and that height would stretch the desktop once the screen widens.
   */
  function keepHeight() {
    if (!deps.wide()) return;
    const now = layout();
    layoutElement.style.removeProperty('--desk-height');
    if (!flat(now.call)) render(moveCall(now, 'top'));
    layoutElement.style.setProperty('--desk-height', `${layoutElement.getBoundingClientRect().height}px`);
    if (!flat(now.call)) render(now);
  }

  /**
   * Changes the layout and slides every window on the desktop from where it was to its new spot. The window being
   * dragged is left to follow the pointer. `always` lays the desktop out again even when the layout is the same,
   * for a window gone into the dock or back, which can change the others' sizes.
   */
  function arrange(next: Layout, always = false) {
    if (next === layout() && !always) return;
    const before = new Map([...windows].map(([id, element]) => [id, boxOf(element)]));
    if (flat(layout().call) && !flat(next.call)) keepHeight();
    if (flat(next.call)) layoutElement.style.removeProperty('--desk-height');
    deps.store.set({ ...deps.store.get(), layout: next });
    render(next);
    const here = onDesktop();
    for (const [id, element] of windows) {
      const was = before.get(id);
      // A window going into the dock, or coming out of it, has its own move.
      if (!was || id === drag?.id || !here.includes(id)) continue;
      void play(element, { from: flight(boxOf(element), was), feel: 'out', speed: 'base' }, deps.motion());
    }
  }

  /**
   * The layout with the dragged window carried to `pointer`, its middle at `centre`, or null while it isn't over
   * anywhere new: the call by the arm of the plus sign its middle is in, a small window by where the pointer is.
   */
  function landing(current: Drag, pointer: Point, centre: Point): Layout | null {
    if (!current.lifted) return null;
    const { room, spots, layout: was } = current.lifted;
    if (current.id === 'call') {
      const where = callZone(centre, room);
      return where ? moveCall(was, where, onDesktop()) : null;
    }
    const aim = aimAt(was, current.id, pointer, spots, onDesktop());
    return aim ? place(was, current.id, aim, onDesktop()) : null;
  }

  /** The dashed outline over the room the dragged window will fill, in the layout's own coordinates. */
  function showOutline(element: HTMLElement | null) {
    if (!outline) return;
    outline.hidden = element === null;
    if (!element) return;
    const room = layoutElement.getBoundingClientRect();
    const box = boxOf(element);
    const moved = drag ? currentShift(element) : { x: 0, y: 0 };
    Object.assign(outline.style, {
      left: `${box.left - moved.x - room.left}px`,
      top: `${box.top - moved.y - room.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
  }

  /** How far the dragged window is drawn from its spot. */
  function currentShift(element: HTMLElement): Point {
    const [x = '0', y = '0'] = element.style.translate.split(' ');
    return { x: Number.parseFloat(x) || 0, y: Number.parseFloat(y) || 0 };
  }

  /** Keeps the dragged window under the pointer, wherever its spot is now. */
  function follow(current: Drag, pointer: Point) {
    const shift = currentShift(current.element);
    const box = boxOf(current.element);
    const spotLeft = box.left - shift.x;
    const spotTop = box.top - shift.y;
    const x = pointer.x - current.grab.x - spotLeft;
    const y = pointer.y - current.grab.y - spotTop;
    current.element.style.translate = `${x}px ${y}px`;
  }

  function pickUp(current: Drag) {
    const box = (spot: Spot): Box => {
      const marker = spotBoxes.get(spot);
      return marker ? boxOf(marker) : EMPTY;
    };
    current.lifted = {
      centre: middle(boxOf(current.element)),
      // Spot a is the top of the wide column, e the bottom of the narrow one: between them, every window's room.
      room: around(box('a'), box('e')),
      spots: new Map(SPOTS.map((spot) => [spot, box(spot)])),
      layout: layout(),
    };
    current.moving = true;
    current.element.toggleAttribute('data-dragging', true);
    showOutline(current.element);
  }

  function move(current: Drag, pointer: Point) {
    follow(current, pointer);
    // The window's middle as the pointer carries it, from where it was lifted: a window that changes shape on the
    // way (the call standing up) doesn't move it.
    const centre = current.lifted && {
      x: current.lifted.centre.x + pointer.x - current.start.x,
      y: current.lifted.centre.y + pointer.y - current.start.y,
    };
    const next = centre && landing(current, pointer, centre);
    if (next && !sameLayout(next, layout())) {
      arrange(next);
      // The spot may have moved under the window: keep it under the pointer, and the outline on its new spot.
      follow(current, pointer);
    }
    showOutline(current.element);
  }

  function letGo(current: Drag) {
    const { element } = current;
    const was = boxOf(element);
    element.style.translate = '';
    element.toggleAttribute('data-dragging', false);
    showOutline(null);
    void play(element, { from: flight(boxOf(element), was), feel: 'spring', speed: 'base' }, deps.motion());
  }

  for (const [id, element] of windows) {
    const handle = element.querySelector<HTMLElement>('[data-drag-handle]');
    if (!handle) continue;
    handle.addEventListener('pointerdown', (event) => {
      const onControl = event.target instanceof Element && event.target.closest('button, a');
      if (!deps.wide() || event.button !== 0 || onControl || drag) return;
      const box = boxOf(element);
      drag = {
        id,
        element,
        pointer: event.pointerId,
        start: { x: event.clientX, y: event.clientY },
        grab: { x: event.clientX - box.left, y: event.clientY - box.top },
        moving: false,
        lifted: null,
      };
      handle.setPointerCapture?.(event.pointerId);
    });
    handle.addEventListener('pointermove', (event) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      const pointer = { x: event.clientX, y: event.clientY };
      if (!drag.moving && Math.hypot(pointer.x - drag.start.x, pointer.y - drag.start.y) < DRAG_AFTER) return;
      if (!drag.moving) pickUp(drag);
      move(drag, pointer);
    });
    const end = (event: PointerEvent) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      if (drag.moving) letGo(drag);
      drag = null;
    };
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    handle.addEventListener('keydown', (event) => {
      const direction = ARROWS[event.key];
      if (!direction || !deps.wide() || drag) return;
      event.preventDefault();
      arrange(step(layout(), id, direction, onDesktop()));
    });
  }

  // Back out of the dock, a window goes where it was and the others make room; gone into it, the window left alone
  // in its column can change size.
  layoutElement.addEventListener(HOME_EVENT, (event) => {
    const change = readHomeChange(event);
    if (!change) return;
    arrange(change.open ? bringBack(layout(), change.id, onDesktop()) : layout(), true);
  });

  // Only side by side can a title bar be reached to move its window with the keyboard.
  const syncHandles = () => {
    for (const element of windows.values()) {
      const handle = element.querySelector<HTMLElement>('[data-drag-handle]');
      if (handle) handle.tabIndex = deps.wide() ? 0 : -1;
    }
  };
  // A desktop left with the call standing keeps the lying-across height too: measured as the page arrives, and again
  // each time the desktop settles at a new width, since the windows lying across are taller the narrower it is.
  const keepStandingHeight = () => {
    if (!flat(layout().call)) keepHeight();
  };
  deps.onWideChange(syncHandles);
  deps.onResize(keepStandingHeight);
  syncHandles();
  keepStandingHeight();
  render(layout());
}

const EMPTY: Box = { left: 0, top: 0, width: 0, height: 0 };

const flat = (place: CallPlace) => place === 'top' || place === 'bottom';
