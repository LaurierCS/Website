/**
 * What every arcade.exe game is, so one game screen (`lib/games/screen.ts`) can play any of them. A game's rules
 * are pure: from a seed to a first state, then one fixed step at a time with whatever the player did, so the
 * rules are tested without a page, a clock or a canvas. Drawing and reading the keys live with the screen.
 */
import { z } from 'zod';

/** The arcade's games, in the order their cartridges sit. A new game adds its id here and its rules beside these. */
export const GAME_IDS = ['coco-hop', 'coco-flap', 'krill-crossing', 'doug-launch'] as const;
export type GameId = (typeof GAME_IDS)[number];

export const GameIdSchema = z.enum(GAME_IDS);

/** How far each step moves the world on, in milliseconds. Fixed, so a game plays the same on any screen. */
export const STEP_MS = 1000 / 60;

/** A point in a game's world, in its own units (the canvas scales the world to fit). */
export type Point = Readonly<{ x: number; y: number }>;

/** A box in a game's world: its top-left corner and its size. */
export type Box = Readonly<{ x: number; y: number; width: number; height: number }>;

export type Game<State, Command> = Readonly<{
  /** The world's size, in its own units. */
  width: number;
  height: number;
  start: (seed: number) => State;
  /** The world one step (`STEP_MS`) on, after the player's commands since the last step. */
  step: (state: State, commands: readonly Command[]) => State;
  score: (state: State) => number;
  isOver: (state: State) => boolean;
}>;

/** Whether two boxes overlap. */
export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** `box` made smaller by `by` on every side, so a near miss doesn't count as a hit. */
export function inset(box: Box, by: number): Box {
  return { x: box.x + by, y: box.y + by, width: box.width - by * 2, height: box.height - by * 2 };
}

/**
 * The next number from 0 up to 1 in a repeatable stream (mulberry32), and the seed for the one after. A game keeps
 * the seed in its state, so the same seed always builds the same level and tests can pin one down.
 */
export function roll(seed: number): Readonly<{ value: number; seed: number }> {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}

/** A number from `min` up to `max`, from `roll`. */
export function between(roll: number, min: number, max: number): number {
  return min + roll * (max - min);
}
