/**
 * One run of a game, as the game window sees it: whatever the game, it steps, draws, scores and takes keys and
 * presses the same way. `makeSession` wraps a game's pure rules (`Game`) with how it's drawn and played, so the
 * window never needs to know a game's own state or commands.
 */
import type { Game, Point } from './game';

/** The mascots the games draw, loaded once by the window. */
export type GameArt = Readonly<Record<'coco' | 'krill' | 'doug', HTMLImageElement>>;

/** The site's colours, read from its tokens (`GAME_COLORS` names each one's), so games use the brand's palette. */
export const GAME_COLORS = {
  pink: '--pink',
  orange: '--orange',
  yellow: '--yellow',
  sky: '--light-blue',
  blue: '--blue',
  board: '--bg-board',
  chip: '--bg-chip',
  line: '--border',
  muted: '--muted',
  paper: '--bg-file',
  live: '--live',
  raised: '--bg-raised',
  ink: '--ink',
  pinkInk: '--pink-ink',
  orangeInk: '--orange-ink',
  yellowInk: '--yellow-ink',
  blueInk: '--blue-ink',
} as const;
export type GameColors = Readonly<Record<keyof typeof GAME_COLORS, string>>;

export type Paint = Readonly<{
  context: CanvasRenderingContext2D;
  art: GameArt;
  colors: GameColors;
  /**
   * For a game that `spills`: the page round the window, in the game's own units like `context`, where only what
   * is outside the game's canvas shows. Null when there's nowhere to draw it.
   */
  outside: CanvasRenderingContext2D | null;
}>;

export type PointerPhase = 'down' | 'move' | 'up';

/** How a game is drawn and played, around its rules. */
export type Controls<S, C> = Readonly<{
  draw: (state: S, paint: Paint) => void;
  /** The command a key gives, or null for a key the game doesn't use. */
  key: (key: string) => C | null;
  /** The command letting go of a key gives, for a game where a key is held, like ducking in Coco Hop. */
  keyUp?: (key: string) => C | null;
  /** The command a press gives, or null; `at` is in the game's world, `from` is where the press started. */
  pointer: (phase: PointerPhase, at: Point, from: Point) => C | null;
  /** A line about the run beside the score, like the level and shots left. */
  status?: (state: S) => string;
  /** Whether a run that's over was won, for a game that can be finished. */
  won?: (state: S) => boolean;
  /** Whether the game draws past its window onto the page round it, like Doug flying out of Doug Launch. */
  spills?: boolean;
}>;

export type Session = Readonly<{
  width: number;
  height: number;
  step: () => void;
  draw: (paint: Paint) => void;
  score: () => number;
  isOver: () => boolean;
  status: () => string;
  won: () => boolean;
  spills: boolean;
  /** Queues what the key does, and says whether the game used it. */
  key: (key: string) => boolean;
  /** Queues what letting go of the key does, and says whether the game used it. */
  release: (key: string) => boolean;
  pointer: (phase: PointerPhase, at: Point, from: Point) => boolean;
}>;

export function makeSession<S, C>(game: Game<S, C>, controls: Controls<S, C>, seed: number): Session {
  let state = game.start(seed);
  let queued: C[] = [];
  const queue = (command: C | null) => {
    if (command === null) return false;
    queued.push(command);
    return true;
  };
  return {
    width: game.width,
    height: game.height,
    step() {
      state = game.step(state, queued);
      queued = [];
    },
    draw: (paint) => controls.draw(state, paint),
    score: () => game.score(state),
    isOver: () => game.isOver(state),
    status: () => controls.status?.(state) ?? '',
    won: () => controls.won?.(state) ?? false,
    spills: controls.spills ?? false,
    key: (key) => queue(controls.key(key)),
    release: (key) => queue(controls.keyUp?.(key) ?? null),
    pointer: (phase, at, from) => queue(controls.pointer(phase, at, from)),
  };
}

/** A game's cartridge for the window: a new run from a seed. */
export type Cartridge = Readonly<{ newRun: (seed: number) => Session }>;
