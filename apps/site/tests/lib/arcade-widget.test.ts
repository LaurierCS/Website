import { getByRole } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import ArcadeWindow from '../../src/components/desktop/ArcadeWindow.astro';
import { ARCADE } from '../../src/content/arcade';
import { cartridgeInfo, wireArcade } from '../../src/lib/arcade-widget';
import type { GameId } from '../../src/lib/games/game';

function memoryStorage(start: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(start));
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

const FLIGHT = { fly: 1000, insert: 1200 };

/**
 * arcade.exe rendered the way the site renders it, then run in a browser-like page. `flight` is the cartridge's
 * flight timing, null for reduced motion.
 */
async function openArcade(storage = memoryStorage(), flight: typeof FLIGHT | null = null) {
  const container = await AstroContainer.create();
  const page = new JSDOM(await container.renderToString(ArcadeWindow)).window;
  const root = page.document.querySelector<HTMLElement>('arcade-cabinet');
  if (!root) throw new Error('arcade.exe is missing.');
  let tell: (running: GameId | null) => void = () => undefined;
  wireArcade(root, { storage, watch: (listener) => (tell = listener), flight: () => flight });
  const cartridge = (name: string) => getByRole(root, 'button', { name });
  const start = root.querySelector<HTMLButtonElement>('[data-arcade-start]');
  if (!start) throw new Error('The start button is missing.');
  return { page, root, cartridge, start, tell: (game: GameId | null) => tell(game) };
}

/** What the start button says: its one label that shows, not the hidden ones that keep it a steady width. */
const shownLabel = (start: HTMLElement) => start.querySelector('[data-label]')?.textContent;

/**
 * Draws the handheld on screen (as beside a standing call) with `game`'s cartridge in its slot, and records the
 * animations played on the page.
 */
function showHandheld(root: HTMLElement, game: GameId) {
  const view = root.ownerDocument.defaultView;
  const inSlot = root.querySelector<HTMLElement>(`[data-slot-cartridge="${game}"]`);
  if (!view || !inSlot) throw new Error('The handheld slot is missing.');
  inSlot.getBoundingClientRect = () => view.DOMRect.fromRect({ x: 100, y: 100, width: 80, height: 100 });
  // Every animation finishes when `land` is called.
  let land: () => void = () => undefined;
  const finished = new Promise<void>((resolve) => (land = resolve));
  const animate = vi.fn<HTMLElement['animate']>(() => ({ finished }) as unknown as Animation);
  view.HTMLElement.prototype.animate = animate;
  return Object.assign(animate, { land: () => land() });
}

describe('arcade.exe', () => {
  it('starts on the first cartridge, saying what it is and that there is no best yet', async () => {
    const { root, cartridge, start } = await openArcade();
    expect(cartridge('Coco Hop').getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('[data-arcade-name]')?.textContent).toBe('Coco Hop');
    expect(root.querySelector('[data-arcade-info]')?.textContent).toBe(`hop the code · ${ARCADE.noBest}`);
    expect(start.dataset.game).toBe('coco-hop');
    expect(shownLabel(start)).toBe(ARCADE.start);
  });

  it('flies a copy of the picked cartridge over the page into the handheld while it shows', async () => {
    const { root, cartridge } = await openArcade(memoryStorage(), FLIGHT);
    const animate = showHandheld(root, 'coco-flap');
    cartridge('Coco Flap').click();
    const copy = root.ownerDocument.body.lastElementChild;
    expect(copy?.getAttribute('data-slot-cartridge')).toBe('coco-flap');
    expect(copy?.getAttribute('aria-hidden')).toBe('true');
    // The copy's flight over, then the one in the slot sliding in from where it stops.
    expect(animate).toHaveBeenCalledTimes(2);
    expect(animate.mock.calls[0]?.[1]).toMatchObject({ duration: 1000 });
    expect(animate.mock.calls[1]?.[1]).toMatchObject({ duration: 2200 });
    // Picking the one already in the slot has nothing to fly, and no other can be picked until it's in.
    cartridge('Coco Flap').click();
    cartridge('Krill Crossing').click();
    expect(animate).toHaveBeenCalledTimes(2);
    expect(root.dataset.game).toBe('coco-flap');
    // Once it has clicked in, and its copy is gone, the next can be picked.
    animate.land();
    await Promise.resolve();
    await Promise.resolve();
    expect(root.ownerDocument.body.querySelector('body > [data-slot-cartridge]')).toBeNull();
    cartridge('Krill Crossing').click();
    expect(root.dataset.game).toBe('krill-crossing');
  });

  it('just picks, with no flight, for reduced motion or with the handheld off screen', async () => {
    const reduced = await openArcade();
    const still = showHandheld(reduced.root, 'coco-flap');
    reduced.cartridge('Coco Flap').click();
    expect(still).not.toHaveBeenCalled();
    expect(reduced.root.dataset.game).toBe('coco-flap');

    const flat = await openArcade(memoryStorage(), FLIGHT);
    const view = flat.root.ownerDocument.defaultView;
    const animate = vi.fn();
    if (view) view.HTMLElement.prototype.animate = animate;
    flat.cartridge('Coco Flap').click();
    expect(animate).not.toHaveBeenCalled();
  });

  it('picks a cartridge on a click, with its best on this device', async () => {
    const { root, cartridge, start } = await openArcade(memoryStorage({ 'lcs-arcade-best': '{"doug-launch":412}' }));
    cartridge('Doug Launch').click();
    expect(cartridge('Doug Launch').getAttribute('aria-pressed')).toBe('true');
    expect(cartridge('Coco Hop').getAttribute('aria-pressed')).toBe('false');
    expect(root.dataset.accent).toBe('pink');
    expect(root.dataset.game).toBe('doug-launch');
    expect(root.querySelector('[data-arcade-info]')?.textContent).toBe('launch at bugs · best 00412');
    expect(start.dataset.game).toBe('doug-launch');
  });

  it('moves along the row with the arrow keys, round from the last to the first', async () => {
    const { page, cartridge } = await openArcade();
    cartridge('Coco Hop').dispatchEvent(new page.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(cartridge('Doug Launch').getAttribute('aria-pressed')).toBe('true');
    expect(page.document.activeElement).toBe(cartridge('Doug Launch'));
    expect(cartridge('Doug Launch').tabIndex).toBe(0);
    expect(cartridge('Coco Hop').tabIndex).toBe(-1);
  });

  it('moves down and up the stack beside the handheld with the arrow keys', async () => {
    const { page, cartridge } = await openArcade();
    cartridge('Coco Hop').dispatchEvent(new page.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(cartridge('Coco Flap').getAttribute('aria-pressed')).toBe('true');
    cartridge('Coco Flap').dispatchEvent(new page.KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(cartridge('Coco Hop').getAttribute('aria-pressed')).toBe('true');
  });

  it('presses the window’s start button from the handheld’s start key, which stays out of the Tab order', async () => {
    const { root, cartridge, start } = await openArcade();
    const pocketStart = root.querySelector<HTMLButtonElement>('[data-pocket-start]');
    if (!pocketStart) throw new Error('The handheld has no start key.');
    expect(pocketStart.tabIndex).toBe(-1);
    cartridge('Krill Crossing').click();
    let pressed: string | undefined;
    start.addEventListener('click', () => (pressed = start.dataset.game));
    pocketStart.click();
    expect(pressed).toBe('krill-crossing');
  });

  it('keeps the start button one width, sized to its longer label, and names it by the label showing', async () => {
    const { root, start } = await openArcade();
    const hidden = [...start.querySelectorAll('[aria-hidden="true"]')].map((label) => label.textContent?.trim());
    expect(hidden).toEqual([ARCADE.start, ARCADE.close]);
    expect(getByRole(root, 'button', { name: ARCADE.start })).toBe(start);
  });

  it('turns the start button into Close game for the game running, and only on its own cartridge', async () => {
    const { cartridge, start, tell } = await openArcade();
    tell('coco-hop');
    expect(shownLabel(start)).toBe(ARCADE.close);
    expect(start.dataset.closeWindow).toBe('game');
    expect(start.hasAttribute('data-open-window')).toBe(false);

    cartridge('Coco Flap').click();
    expect(shownLabel(start)).toBe(ARCADE.start);
    expect(start.dataset.openWindow).toBe('game');
    expect(start.hasAttribute('data-close-window')).toBe(false);

    tell(null);
    cartridge('Coco Hop').click();
    expect(shownLabel(start)).toBe(ARCADE.start);
  });

  it('says the best as five digits', () => {
    expect(cartridgeInfo('krill-crossing', 7)).toBe('cross campus · best 00007');
  });
});
