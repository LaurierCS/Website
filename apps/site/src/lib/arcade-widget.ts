/**
 * arcade.exe's cartridges in the browser. Picking one (a click, or the arrow keys along the row or down the stack)
 * lifts it and shows its name, what you do and your best on this device; arcade.exe carries the pick
 * (`data-game`) for the handheld it turns into beside a standing call. The start button then opens that game's
 * window, and the handheld's start key (`data-pocket-start`) presses it too. While that game is running, the
 * button closes it instead. Picked from the stack beside the handheld, the cartridge flies into its slot
 * (`lib/cartridge-flight.ts`), and no other can be picked until it has clicked in.
 */
import { ARCADE } from '../content/arcade';
import { type FlightTiming, flyCartridge } from './cartridge-flight';
import { oneOf, requiredElement } from './dom';
import { GAME_IDS, type GameId } from './games/game';
import { readBest, scoreText } from './games/scores';

export type ArcadeDeps = Readonly<{
  storage: Storage | null;
  /** Calls `listener` with the game running after every change to the desktop's windows. */
  watch: (listener: (running: GameId | null) => void) => void;
  /** How long a cartridge's flight into the handheld and its slide into the slot take, or null for reduced motion. */
  flight: () => FlightTiming | null;
}>;

/** What goes under the game's name: what you do in it, then your best or that there isn't one yet. */
export function cartridgeInfo(game: GameId, best: number | undefined): string {
  const score = best === undefined ? ARCADE.noBest : `${ARCADE.best} ${scoreText(best)}`;
  return `${ARCADE.games[game].verb} · ${score}`;
}

// The arrow keys along the row, or up and down the stack beside the handheld.
const STEPS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export function wireArcade(root: HTMLElement, deps: ArcadeDeps): void {
  const cartridges = [...root.querySelectorAll<HTMLButtonElement>('[data-cartridge]')];
  const name = requiredElement<HTMLElement>(root, '[data-arcade-name]');
  const info = requiredElement<HTMLElement>(root, '[data-arcade-info]');
  const start = requiredElement<HTMLButtonElement>(root, '[data-arcade-start]');
  const startLabel = requiredElement<HTMLElement>(start, '[data-label]');
  const pocketStart = root.querySelector<HTMLButtonElement>('[data-pocket-start]');
  const front = root.querySelector<HTMLElement>('[data-pocket-front]');

  const gameOf = (cartridge: HTMLButtonElement) => oneOf(GAME_IDS, cartridge.dataset.cartridge ?? '');
  const first = cartridges[0];
  let picked: GameId = first ? gameOf(first) : GAME_IDS[0];
  let running: GameId | null = null;
  // While a cartridge flies into the handheld, the others wait.
  let flying = false;

  function show() {
    const game = ARCADE.games[picked];
    for (const cartridge of cartridges) {
      const isPicked = gameOf(cartridge) === picked;
      cartridge.setAttribute('aria-pressed', String(isPicked));
      // One stop on the row for the Tab key; the arrows move along it.
      cartridge.tabIndex = isPicked ? 0 : -1;
    }
    name.textContent = game.name;
    root.dataset.accent = game.accent;
    root.dataset.game = picked;
    info.textContent = cartridgeInfo(picked, readBest(deps.storage)[picked]);
    start.dataset.game = picked;
    const closes = running === picked;
    startLabel.textContent = closes ? ARCADE.close : ARCADE.start;
    // The window stage reads these: one to open the game's window, the other to close it.
    if (closes) {
      start.removeAttribute('data-open-window');
      start.removeAttribute('aria-haspopup');
      start.dataset.closeWindow = 'game';
    } else {
      delete start.dataset.closeWindow;
      start.dataset.openWindow = 'game';
      start.setAttribute('aria-haspopup', 'dialog');
    }
  }

  /**
   * Picks `cartridge`'s game. Beside a standing call, where the handheld shows, its cartridge flies from the stack
   * into the slot; anywhere else, or with reduced motion, it's just picked.
   */
  function pick(cartridge: HTMLButtonElement) {
    const game = gameOf(cartridge);
    if (game === picked || flying) return;
    // Measured before the pick, while it still sits in the stack rather than as the empty outline it leaves.
    const from = cartridge.getBoundingClientRect();
    picked = game;
    show();
    const timing = deps.flight();
    const inSlot = root.querySelector<HTMLElement>(`[data-slot-cartridge="${game}"]`);
    // No width means the handheld isn't drawn: arcade.exe is its usual size, not grown beside the call.
    if (!timing || !inSlot || !front || inSlot.getBoundingClientRect().width === 0) return;
    flying = true;
    void flyCartridge(inSlot, from, front.getBoundingClientRect().top, timing).then(() => {
      flying = false;
    });
  }

  for (const [index, cartridge] of cartridges.entries()) {
    cartridge.addEventListener('click', () => pick(cartridge));
    cartridge.addEventListener('keydown', (event) => {
      const step = STEPS[event.key];
      if (step === undefined) return;
      event.preventDefault();
      const next = cartridges[(index + step + cartridges.length) % cartridges.length];
      if (!next || flying) return;
      pick(next);
      next.focus();
    });
  }

  pocketStart?.addEventListener('click', () => start.click());

  deps.watch((game) => {
    running = game;
    show();
  });
  show();
}
