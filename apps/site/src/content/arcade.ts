/**
 * The words on arcade.exe and its games: each cartridge's name, what you do in it and how to play, and what the
 * game screen says between runs. Marketing changes these; a new game adds its id in `lib/games/game.ts`, its
 * rules beside it and its words here.
 */
import type { GameId } from '../lib/games/game';

/** A cartridge's accent: its shell and its name. */
export type ArcadeAccent = 'orange' | 'sky' | 'yellow' | 'pink';

export type ArcadeGame = Readonly<{
  name: string;
  /** What you do in it, under its name. */
  verb: string;
  accent: ArcadeAccent;
  /** How to play, by keyboard and by touch, under the game. */
  keys: string;
  touch: string;
}>;

export const ARCADE = {
  fileName: 'arcade.exe',
  cartridgesLabel: 'Games',
  start: 'Press start',
  /** The start button while its game is running: it ends the run. */
  close: 'Close game',
  /** Before a best score, like "best 00412". */
  best: 'best',
  noBest: 'no best yet',
  /** The game window's name in its title bar, after the game's. */
  windowName: 'arcade.exe',
  /** The handheld arcade.exe turns into beside a standing call: its maker and model, and its two small keys. */
  pocket: { brand: 'LCS', model: 'pocket', select: 'select', start: 'start' },
  screen: {
    ready: 'Press space or tap to start',
    over: 'Game over',
    won: 'All levels cleared',
    newBest: 'New best',
    /** Over a run that was hidden (its window minimized or another opened over it), until a key or tap. */
    paused: 'Paused',
    resume: 'Space or tap to carry on',
    again: 'Space or tap to play again',
    score: 'score',
    /** Doug Launch's line beside the score, like "level 2/3 · 1 shots left". */
    level: 'level',
    shots: 'shots left',
  },
  games: {
    'coco-hop': {
      name: 'Coco Hop',
      verb: 'hop the code',
      accent: 'orange',
      keys: 'Space to hop, hold down to duck',
      touch: 'Tap to hop, swipe down to duck',
    },
    'coco-flap': {
      name: 'Coco Flap',
      verb: 'fly the stacks',
      accent: 'sky',
      keys: 'Space to flap',
      touch: 'Tap to flap',
    },
    'krill-crossing': {
      name: 'Krill Crossing',
      verb: 'cross campus',
      accent: 'yellow',
      keys: 'Arrow keys to hop',
      touch: 'Swipe to hop, tap to go up',
    },
    'doug-launch': {
      name: 'Doug Launch',
      verb: 'launch at bugs',
      accent: 'pink',
      keys: 'Arrows to pull back, space to let go',
      touch: 'Drag Doug back and let go',
    },
  },
} as const satisfies Readonly<{
  fileName: string;
  cartridgesLabel: string;
  start: string;
  close: string;
  best: string;
  noBest: string;
  windowName: string;
  pocket: Readonly<Record<'brand' | 'model' | 'select' | 'start', string>>;
  screen: Readonly<
    Record<
      'ready' | 'over' | 'won' | 'newBest' | 'paused' | 'resume' | 'again' | 'score' | 'level' | 'shots',
      string
    >
  >;
  games: Readonly<Record<GameId, ArcadeGame>>;
}>;
