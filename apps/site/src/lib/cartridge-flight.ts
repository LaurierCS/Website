/**
 * The way a cartridge picked from the stack beside the handheld gets into its slot: it flies over to stand just
 * above the slot, growing from its size in the stack on the way with a little tilt, then slides in slowly behind
 * the handheld's front and clicks into place: a small push past home and back.
 *
 * A copy does the flying, over the page, so arcade.exe's window doesn't cut it off on the way. Standing over the
 * slot it hands over to the cartridge in the slot itself, raised to the same place, which slides in from there:
 * that one is behind the handheld's front already, so it never shows over it.
 */
import type { Box } from './desktop-layout';

const middle = (box: Box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });

/** How long the flight over takes, then the slide into the slot, in milliseconds. */
export type FlightTiming = Readonly<{ fly: number; insert: number }>;

// Halfway over it is a little bigger than in the slot and tilted, arcing above where it will slide in from. Sizes
// are parts of the cartridge's own; the tilt is in degrees.
const GROWN = 1.15;
const TILT = -12;
const ARC = 0.4;
// Most of the slide is slow; the last part is the click: past home by a few pixels, then back.
const SLIDE = 0.85;
const CLICK_PAST = 3;

/** How far the cartridge in the slot stands raised, standing on the handheld's front (`mouth`) just above it. */
export function raisedBy(slot: Box, mouth: number): number {
  return Math.max(0, slot.top + slot.height - mouth);
}

/**
 * The copy's flight, laid over the slot (`slot`): from the picked cartridge in the stack (`stack`) to standing
 * just above the slot, `raised` pixels up.
 */
export function copyFlight(stack: Box, slot: Box, raised: number): Keyframe[] {
  const from = middle(stack);
  const to = middle(slot);
  const x = from.x - to.x;
  const y = from.y - to.y;
  return [
    { offset: 0, translate: `${x}px ${y}px`, scale: `${stack.width / slot.width}`, rotate: '0deg' },
    {
      offset: 0.5,
      translate: `${x / 2}px ${Math.min(y, -raised) - slot.height * ARC}px`,
      scale: `${GROWN}`,
      rotate: `${TILT}deg`,
    },
    { offset: 1, translate: `0px ${-raised}px`, scale: '1', rotate: '0deg' },
  ];
}

/**
 * The cartridge in the slot, over the whole flight: hidden while the copy flies, then shown where the copy stops,
 * `raised` pixels up, to slide in slowly and click.
 */
export function slotSlide(raised: number, timing: FlightTiming): Keyframe[] {
  const over = timing.fly / (timing.fly + timing.insert);
  const sliding = over + (1 - over) * SLIDE;
  const down = (by: number) => ({ translate: `0px ${by}px`, opacity: 1 });
  return [
    { offset: 0, translate: `0px ${-raised}px`, opacity: 0 },
    { offset: over, translate: `0px ${-raised}px`, opacity: 0 },
    { offset: over, ...down(-raised), easing: 'ease-out' },
    { offset: sliding, ...down(-CLICK_PAST * 2), easing: 'ease-in' },
    { offset: sliding + (1 - sliding) / 2, ...down(CLICK_PAST), easing: 'ease-out' },
    { offset: 1, ...down(0) },
  ];
}

/**
 * Plays it on the page: a copy of `cartridge` (the one in the slot, at rest there) flies from `stack` to just
 * above it, then it slides in itself. `mouth` is the handheld front's top edge. Resolves once it has clicked in.
 */
export function flyCartridge(cartridge: HTMLElement, stack: Box, mouth: number, timing: FlightTiming): Promise<void> {
  const page = cartridge.ownerDocument;
  const view = page.defaultView;
  if (!view || typeof cartridge.animate !== 'function') return Promise.resolve();
  const slot = cartridge.getBoundingClientRect();
  const copy = cartridge.cloneNode(true);
  if (!(copy instanceof view.HTMLElement)) return Promise.resolve();
  // Laid over the slot on the page itself, above everything, and shown whatever hides it in the handheld.
  Object.assign(copy.style, {
    position: 'absolute',
    left: `${slot.left + view.scrollX}px`,
    top: `${slot.top + view.scrollY}px`,
    width: `${slot.width}px`,
    height: `${slot.height}px`,
    margin: '0',
    display: 'flex',
    zIndex: '50',
    pointerEvents: 'none',
  });
  copy.setAttribute('aria-hidden', 'true');
  page.body.append(copy);
  const raised = raisedBy(slot, mouth);
  // Held at its last frame until it's gone, so it can't flash back down over the handheld for a frame.
  const flight = copy.animate(copyFlight(stack, slot, raised), {
    duration: timing.fly,
    easing: 'ease-in-out',
    fill: 'forwards',
  });
  const gone = () => copy.remove();
  void flight.finished.then(gone, gone);
  const slide = cartridge.animate(slotSlide(raised, timing), { duration: timing.fly + timing.insert });
  return slide.finished.then(
    () => undefined,
    () => undefined,
  );
}
