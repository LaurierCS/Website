/**
 * The game window's screen in the browser: the canvas a game is drawn on, the score and best under it, and the
 * line over it between runs. Starting a game from arcade.exe loads its cartridge and waits for the first key or
 * tap; the run steps sixty times a second whatever the screen's own rate, so it plays the same everywhere.
 * Hiding the window pauses the run until a key or tap once it's back, and closing it ends the run; a run that
 * ends keeps its score if it's a best.
 *
 * A game that spills past its window gets a see-through layer over the whole page while it runs, lined up with
 * its canvas, that shows only what's outside the canvas. It's a popover inside the window, so it sits above a
 * window open as a modal too, and presses go through it to the page.
 */
import { ARCADE } from '../../content/arcade';
import { GAME_EVENT, readGameStart, readWindowChange, WINDOW_EVENT } from '../desktop-windows';
import { requiredElement } from '../dom';
import { type GameId, type Point, STEP_MS } from './game';
import { keepBest, readBest, scoreText } from './scores';
import type { Cartridge, GameArt, GameColors, PointerPhase, Session } from './session';

export type ScreenDeps = Readonly<{
  load: (game: GameId) => Promise<Cartridge>;
  frame: (callback: (ms: number) => void) => number;
  cancelFrame: (id: number) => void;
  context: (canvas: HTMLCanvasElement) => CanvasRenderingContext2D | null;
  pixelRatio: () => number;
  storage: Storage | null;
  /** Whether the pointer is a finger, so the line under the game says to tap rather than press keys. */
  coarse: boolean;
  art: GameArt;
  colors: GameColors;
  seed: () => number;
  now: () => number;
}>;

type Phase = 'idle' | 'ready' | 'playing' | 'paused' | 'over';

// Keys a game might use; held down in the window, they shouldn't scroll the page too.
const GAME_KEYS = new Set([' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
// After a run ends, a moment before a press starts the next, so a frantic tap doesn't skip the score.
const OVER_PAUSE_MS = 500;
// The longest stretch one frame catches up on, so a tab coming back doesn't fast-forward the run.
const MAX_CATCH_UP_MS = 250;
// How far past the canvas the outside layer reaches, in the game's units: well past any screen.
const OUTSIDE_REACH = 100_000;

export function wireScreen(root: HTMLElement, dialog: HTMLElement, deps: ScreenDeps): void {
  const canvas = requiredElement<HTMLCanvasElement>(root, '[data-game-canvas]');
  const overlay = requiredElement<HTMLElement>(root, '[data-overlay]');
  const overlayTitle = requiredElement<HTMLElement>(overlay, '[data-overlay-title]');
  const overlayLine = requiredElement<HTMLElement>(overlay, '[data-overlay-line]');
  const score = requiredElement<HTMLElement>(root, '[data-score]');
  const best = requiredElement<HTMLElement>(root, '[data-best]');
  const status = requiredElement<HTMLElement>(root, '[data-status]');
  const hint = requiredElement<HTMLElement>(root, '[data-hint]');
  const title = requiredElement<HTMLElement>(dialog, '[data-window-title]');

  let phase: Phase = 'idle';
  let game: GameId | null = null;
  let cartridge: Cartridge | null = null;
  let session: Session | null = null;
  let loop: number | null = null;
  let last: number | null = null;
  let behind = 0;
  let endedAt = 0;
  let pressedAt: Point | null = null;
  let outsideLayer: HTMLCanvasElement | null = null;

  function say(heading: string, line: string) {
    overlay.hidden = heading === '' && line === '';
    overlayTitle.textContent = heading;
    overlayLine.textContent = line;
  }

  function removeOutside() {
    // Taking a popover out of the page closes it too.
    outsideLayer?.remove();
    outsideLayer = null;
  }

  /** The outside layer cleared and lined up with the canvas for this frame, clipped to outside it; or null. */
  function outside(game: Session): CanvasRenderingContext2D | null {
    if (!game.spills) return null;
    if (!outsideLayer) {
      outsideLayer = canvas.ownerDocument.createElement('canvas');
      outsideLayer.dataset.gameOutside = '';
      outsideLayer.popover = 'manual';
      outsideLayer.setAttribute('aria-hidden', 'true');
      outsideLayer.className =
        'pointer-events-none fixed inset-0 m-0 size-full max-h-none max-w-none border-0 bg-transparent p-0';
      dialog.append(outsideLayer);
      // A browser without popovers still shows it over the page, only not over a modal.
      outsideLayer.showPopover?.();
    }
    const context = deps.context(outsideLayer);
    if (!context) return null;
    const ratio = deps.pixelRatio();
    const width = Math.round(outsideLayer.clientWidth * ratio);
    const height = Math.round(outsideLayer.clientHeight * ratio);
    if (outsideLayer.width !== width || outsideLayer.height !== height) {
      outsideLayer.width = width;
      outsideLayer.height = height;
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    const box = canvas.getBoundingClientRect();
    const scale = (box.width / game.width) * ratio;
    context.setTransform(scale, 0, 0, scale, box.left * ratio, box.top * ratio);
    context.beginPath();
    context.rect(-OUTSIDE_REACH, -OUTSIDE_REACH, OUTSIDE_REACH * 2, OUTSIDE_REACH * 2);
    context.rect(0, 0, game.width, game.height);
    context.clip('evenodd');
    return context;
  }

  function draw() {
    const context = deps.context(canvas);
    if (!session || !context) return;
    const ratio = deps.pixelRatio();
    const width = Math.round(canvas.clientWidth * ratio) || session.width;
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = Math.round((width * session.height) / session.width);
    }
    const scale = canvas.width / session.width;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    const spill = outside(session);
    spill?.save();
    session.draw({ context, art: deps.art, colors: deps.colors, outside: spill });
    spill?.restore();
  }

  function showScore() {
    if (!session || !game) return;
    score.textContent = scoreText(session.score());
    status.textContent = session.status();
    const kept = readBest(deps.storage)[game];
    best.textContent = kept === undefined ? ARCADE.noBest : scoreText(kept);
  }

  function stopLoop() {
    if (loop !== null) deps.cancelFrame(loop);
    loop = null;
    last = null;
    behind = 0;
  }

  function end() {
    if (!session || !game) return;
    stopLoop();
    removeOutside();
    phase = 'over';
    endedAt = deps.now();
    const isBest = keepBest(deps.storage, game, session.score());
    const heading = session.won() ? ARCADE.screen.won : ARCADE.screen.over;
    const result = [`${ARCADE.screen.score} ${scoreText(session.score())}`, ...(isBest ? [ARCADE.screen.newBest] : [])];
    say(heading, `${result.join(' · ')}. ${ARCADE.screen.again}`);
    showScore();
  }

  function tick(ms: number) {
    loop = null;
    if (!session || phase !== 'playing') return;
    behind += Math.min(MAX_CATCH_UP_MS, last === null ? STEP_MS : ms - last);
    last = ms;
    while (behind >= STEP_MS && !session.isOver()) {
      session.step();
      behind -= STEP_MS;
    }
    draw();
    showScore();
    if (session.isOver()) end();
    else loop = deps.frame(tick);
  }

  function play() {
    phase = 'playing';
    say('', '');
    if (loop === null) loop = deps.frame(tick);
  }

  /** Stops a run mid-play where it is, to carry on from there. */
  function pause() {
    if (phase !== 'playing') return;
    stopLoop();
    removeOutside();
    phase = 'paused';
    say(ARCADE.screen.paused, ARCADE.screen.resume);
  }

  function newRun() {
    if (!cartridge) return;
    session = cartridge.newRun(deps.seed());
    phase = 'ready';
    draw();
    showScore();
  }

  /** What a key or press does between runs; true when it was used up restarting or carrying on. */
  function startFromInput(): boolean {
    if (phase === 'paused') {
      play();
      return true;
    }
    if (phase === 'ready') {
      play();
      return false;
    }
    if (phase === 'over') {
      if (deps.now() - endedAt < OVER_PAUSE_MS) return true;
      newRun();
      play();
      return true;
    }
    return phase !== 'playing';
  }

  canvas.addEventListener('keydown', (event) => {
    if (!session || event.repeat) return;
    if (GAME_KEYS.has(event.key)) event.preventDefault();
    if (!GAME_KEYS.has(event.key) && phase !== 'playing') return;
    if (startFromInput()) return;
    session.key(event.key);
  });
  // Letting go only matters mid-run, to a game that holds a key down.
  canvas.addEventListener('keyup', (event) => {
    if (!session || phase !== 'playing') return;
    if (GAME_KEYS.has(event.key)) event.preventDefault();
    session.release(event.key);
  });

  const toWorld = (event: PointerEvent): Point => {
    const box = canvas.getBoundingClientRect();
    const width = session?.width ?? 1;
    const height = session?.height ?? 1;
    return {
      x: ((event.clientX - box.left) / (box.width || 1)) * width,
      y: ((event.clientY - box.top) / (box.height || 1)) * height,
    };
  };
  const press = (phaseOfPress: PointerPhase) => (event: PointerEvent) => {
    if (!session) return;
    const at = toWorld(event);
    if (phaseOfPress === 'down') {
      canvas.focus();
      canvas.setPointerCapture?.(event.pointerId);
      pressedAt = at;
      if (startFromInput()) return;
    }
    if (!pressedAt) return;
    session.pointer(phaseOfPress, at, pressedAt);
    if (phaseOfPress === 'up') pressedAt = null;
  };
  canvas.addEventListener('pointerdown', press('down'));
  canvas.addEventListener('pointermove', press('move'));
  canvas.addEventListener('pointerup', press('up'));
  canvas.addEventListener('pointercancel', press('up'));

  dialog.addEventListener(GAME_EVENT, (event) => {
    const start = readGameStart(event);
    if (!start) return;
    stopLoop();
    removeOutside();
    game = start.game;
    const words = ARCADE.games[start.game];
    title.textContent = `${words.name} · ${ARCADE.windowName}`;
    canvas.setAttribute('aria-label', words.name);
    hint.textContent = deps.coarse ? words.touch : words.keys;
    say(words.name, ARCADE.screen.ready);
    session = null;
    void deps.load(start.game).then((loaded) => {
      // Another game may have been picked while this one loaded.
      if (game !== start.game) return;
      cartridge = loaded;
      newRun();
    });
  });

  dialog.addEventListener(WINDOW_EVENT, (event) => {
    const change = readWindowChange(event);
    if (!change) return;
    if (!change.running) {
      stopLoop();
      removeOutside();
      phase = 'idle';
      session = null;
      game = null;
      return;
    }
    if (!change.shown) {
      pause();
      return;
    }
    canvas.focus();
    draw();
  });
}
