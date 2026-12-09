// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { ARCADE } from '../../../src/content/arcade';
import { GAME_EVENT, type GameStart, WINDOW_EVENT, type WindowChange } from '../../../src/lib/desktop-windows';
import { STEP_MS } from '../../../src/lib/games/game';
import { readBest } from '../../../src/lib/games/scores';
import { wireScreen } from '../../../src/lib/games/screen';
import type { Cartridge, GameArt, GameColors, Paint, Session } from '../../../src/lib/games/session';

/**
 * A stand-in game: each step scores a point, and the run ends at `lastsSteps`. Keys it heard are kept, and so is
 * each time it's drawn; it spills past its window when `spills` is set.
 */
function fakeCartridge(lastsSteps: number, keys: string[], released: string[]): Cartridge {
  return {
    newRun: (): Session => {
      let steps = 0;
      return {
        width: 720,
        height: 300,
        step: () => {
          steps += 1;
        },
        draw: (paint) => {
          paints.push(paint);
        },
        score: () => steps,
        isOver: () => steps >= lastsSteps,
        status: () => '',
        won: () => false,
        spills,
        key: (key) => {
          keys.push(key);
          return true;
        },
        release: (key) => {
          released.push(key);
          return true;
        },
        pointer: () => false,
      };
    },
  };
}

const art: GameArt = { coco: new Image(), krill: new Image(), doug: new Image() };
const colors: GameColors = {
  pink: '',
  orange: '',
  yellow: '',
  sky: '',
  blue: '',
  board: '',
  chip: '',
  line: '',
  muted: '',
  paper: '',
  live: '',
  raised: '',
  ink: '',
  pinkInk: '',
  orangeInk: '',
  yellowInk: '',
  blueInk: '',
};

let frames: ((ms: number) => void)[] = [];
let clock = 0;
let keys: string[] = [];
let released: string[] = [];
let storage: Storage;
let paints: Paint[] = [];
let spills = false;

// A canvas's drawing context that does nothing: the test page can't draw, but the screen still lines things up.
const blankContext = new Proxy({}, { get: () => () => undefined }) as CanvasRenderingContext2D;
const outsideLayer = () => document.querySelector<HTMLCanvasElement>('[data-game-outside]');

/** Runs the next frame the screen asked for, `ms` after the start. */
function frameAt(ms: number) {
  const next = frames.shift();
  next?.(ms);
}

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`The test page has no ${selector}.`);
  return found;
}

const dialog = () => element<HTMLDialogElement>('dialog');
const overlayText = () =>
  `${element('[data-overlay-title]').textContent} / ${element('[data-overlay-line]').textContent}`;
const press = (key: string) => element('[data-game-canvas]').dispatchEvent(new KeyboardEvent('keydown', { key }));
const letGo = (key: string) => element('[data-game-canvas]').dispatchEvent(new KeyboardEvent('keyup', { key }));

async function startGame(start: GameStart = { game: 'coco-hop' }) {
  dialog().dispatchEvent(new CustomEvent(GAME_EVENT, { detail: start }));
  // The cartridge loads on a promise.
  await Promise.resolve();
  await Promise.resolve();
}

function windowChange(change: WindowChange) {
  dialog().dispatchEvent(new CustomEvent(WINDOW_EVENT, { detail: change }));
}

beforeEach(() => {
  frames = [];
  clock = 0;
  keys = [];
  released = [];
  paints = [];
  spills = false;
  storage = window.localStorage;
  storage.clear();
  document.body.innerHTML = `
    <dialog open>
      <h2 data-window-title>arcade.exe</h2>
      <arcade-screen>
        <canvas data-game-canvas tabindex="0"></canvas>
        <div data-overlay><p data-overlay-title></p><p data-overlay-line></p></div>
        <span data-score></span><span data-best></span><span data-status></span><span data-hint></span>
      </arcade-screen>
    </dialog>`;
});

function wire(lastsSteps: number) {
  wireScreen(element('arcade-screen'), dialog(), {
    load: async () => fakeCartridge(lastsSteps, keys, released),
    frame: (callback) => frames.push(callback),
    cancelFrame: () => {
      frames = [];
    },
    context: () => blankContext,
    pixelRatio: () => 1,
    storage,
    coarse: false,
    art,
    colors,
    seed: () => 1,
    now: () => clock,
  });
}

describe('the game window', () => {
  it("names the game in the title bar and waits for the first key, saying how to play", async () => {
    wire(1000);
    await startGame();
    expect(element('[data-window-title]').textContent).toBe(`Coco Hop · ${ARCADE.windowName}`);
    expect(overlayText()).toBe(`Coco Hop / ${ARCADE.screen.ready}`);
    expect(element('[data-hint]').textContent).toBe(ARCADE.games['coco-hop'].keys);
    expect(frames).toHaveLength(0);
  });

  it('starts on a key, passing it on to the game, and steps sixty times a second', async () => {
    wire(1000);
    await startGame();
    press(' ');
    expect(keys).toEqual([' ']);
    expect(element('[data-overlay]').hidden).toBe(true);
    // A second of frames on a 30 Hz screen still makes sixty steps.
    for (let frame = 0; frame <= 30; frame += 1) frameAt((frame * 1000) / 30);
    expect(Number(element('[data-score]').textContent)).toBeGreaterThanOrEqual(60);
    expect(Number(element('[data-score]').textContent)).toBeLessThanOrEqual(62);
  });

  it("doesn't fast-forward after a long gap between frames", async () => {
    wire(1000);
    await startGame();
    press(' ');
    frameAt(0);
    frameAt(10_000);
    expect(Number(element('[data-score]').textContent)).toBeLessThanOrEqual(Math.ceil(250 / STEP_MS) + 1);
  });

  it('ends the run, keeps a new best and says so, then waits a moment before the next', async () => {
    wire(3);
    await startGame();
    press(' ');
    frameAt(0);
    frameAt(100);
    expect(overlayText())
      .toBe(`${ARCADE.screen.over} / score 00003 · ${ARCADE.screen.newBest}. ${ARCADE.screen.again}`);
    expect(readBest(storage)['coco-hop']).toBe(3);
    expect(element('[data-best]').textContent).toBe('00003');

    press(' ');
    expect(frames).toHaveLength(0);
    clock = 1000;
    press(' ');
    expect(element('[data-overlay]').hidden).toBe(true);
    expect(frames).toHaveLength(1);
  });

  it('pauses the run while its window is hidden, then carries on from a key once it is back', async () => {
    wire(1000);
    await startGame();
    press(' ');
    expect(frames).toHaveLength(1);
    windowChange({ shown: false, running: true });
    expect(frames).toHaveLength(0);
    expect(element('[data-overlay]').hidden).toBe(false);
    expect(element('[data-overlay-title]').textContent).toBe(ARCADE.screen.paused);

    windowChange({ shown: true, running: true });
    expect(frames).toHaveLength(0);
    keys.length = 0;
    press(' ');
    // That press only carries on; it doesn't also play into the game.
    expect(keys).toEqual([]);
    expect(element('[data-overlay]').hidden).toBe(true);
    expect(frames).toHaveLength(1);
  });

  it('forgets the run once its window closes', async () => {
    wire(1000);
    await startGame();
    press(' ');
    windowChange({ shown: false, running: false });
    expect(frames).toHaveLength(0);
    keys.length = 0;
    press(' ');
    expect(keys).toEqual([]);
  });

  it('passes a key let go of on to the game mid-run, and not while waiting', async () => {
    wire(1000);
    await startGame();
    letGo('ArrowDown');
    expect(released).toEqual([]);
    press(' ');
    letGo('ArrowDown');
    expect(released).toEqual(['ArrowDown']);
  });

  it('lays a see-through layer over the page for a game that spills past its window', async () => {
    spills = true;
    wire(1000);
    await startGame({ game: 'doug-launch' });
    const layer = outsideLayer();
    expect(layer?.closest('dialog')).toBe(dialog());
    expect(layer?.getAttribute('aria-hidden')).toBe('true');
    expect(layer?.className).toContain('pointer-events-none');
    expect(paints.at(-1)?.outside).toBe(blankContext);
  });

  it('gives a game that stays in its window no layer', async () => {
    wire(1000);
    await startGame();
    expect(outsideLayer()).toBeNull();
    expect(paints.at(-1)?.outside).toBeNull();
  });

  it('takes the layer away when the run ends or the window closes', async () => {
    spills = true;
    wire(3);
    await startGame({ game: 'doug-launch' });
    press(' ');
    frameAt(0);
    frameAt(100);
    expect(outsideLayer()).toBeNull();

    clock = 1000;
    press(' ');
    frameAt(1100);
    expect(outsideLayer()).not.toBeNull();
    windowChange({ shown: false, running: false });
    expect(outsideLayer()).toBeNull();
  });

  it('ignores keys the games never use while waiting', async () => {
    wire(1000);
    await startGame();
    press('a');
    expect(element('[data-overlay]').hidden).toBe(false);
  });
});
