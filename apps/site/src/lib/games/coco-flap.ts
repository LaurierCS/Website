/**
 * Coco Flap: Coco flies through the gaps between stacks of textbooks. Each flap lifts her and she sinks in
 * between; touching a stack or the floor ends the flight. A point for every gap she gets through.
 */
import { type Box, between, type Game, inset, overlaps, roll, STEP_MS } from './game';

export const FLAP = {
  width: 720,
  height: 300,
  coco: { x: 150, width: 36, height: 36 },
  gravity: 1500,
  flapSpeed: 460,
  /** How fast the stacks come on. */
  speed: 190,
  stackWidth: 56,
  gap: 118,
  /** How far apart the stacks are. */
  spacing: 250,
  /** The least room above and below a gap, so every gap can be reached. */
  margin: 36,
} as const;

/** A pair of stacks: one hanging from the top and one standing on the floor, with the gap between them. */
export type Stacks = Readonly<{ x: number; gapTop: number; passed: boolean }>;

export type FlapState = Readonly<{
  /** Coco's top edge, and her speed downwards (up is negative). */
  y: number;
  fall: number;
  stacks: readonly Stacks[];
  passed: number;
  /** How far the stacks have come since the first flap, for the shelves sliding by behind them. */
  distance: number;
  seed: number;
  /** Whether the first flap has happened: she hovers until it does. */
  flying: boolean;
  over: boolean;
}>;

export type FlapCommand = 'flap';

const dt = STEP_MS / 1000;

export function flapCocoBox(state: FlapState): Box {
  const { coco } = FLAP;
  return { x: coco.x, y: state.y, width: coco.width, height: coco.height };
}

/** The top and bottom stacks of a pair, as boxes. */
export function stackBoxes(stacks: Stacks): readonly [Box, Box] {
  const bottomTop = stacks.gapTop + FLAP.gap;
  return [
    { x: stacks.x, y: 0, width: FLAP.stackWidth, height: stacks.gapTop },
    { x: stacks.x, y: bottomTop, width: FLAP.stackWidth, height: FLAP.height - bottomTop },
  ];
}

function newStacks(x: number, seed: number): Readonly<{ stacks: Stacks; seed: number }> {
  const { value, seed: next } = roll(seed);
  const gapTop = Math.round(between(value, FLAP.margin, FLAP.height - FLAP.margin - FLAP.gap));
  return { stacks: { x, gapTop, passed: false }, seed: next };
}

function start(seed: number): FlapState {
  return {
    y: FLAP.height / 2 - FLAP.coco.height / 2,
    fall: 0,
    stacks: [],
    passed: 0,
    distance: 0,
    seed,
    flying: false,
    over: false,
  };
}

function step(state: FlapState, commands: readonly FlapCommand[]): FlapState {
  if (state.over) return state;
  const flapped = commands.includes('flap');
  if (!state.flying && !flapped) return state;

  const fall = flapped ? -FLAP.flapSpeed : state.fall + FLAP.gravity * dt;
  // The ceiling stops her rather than ending the flight.
  const y = Math.max(0, state.y + fall * dt);
  const moved = FLAP.speed * dt;

  let { seed, passed } = state;
  const stacks = state.stacks
    .map((each) => ({ ...each, x: each.x - moved }))
    .filter((each) => each.x + FLAP.stackWidth > 0)
    .map((each) => {
      if (each.passed || each.x + FLAP.stackWidth >= FLAP.coco.x) return each;
      passed += 1;
      return { ...each, passed: true };
    });
  const last = stacks.at(-1);
  if (!last || last.x <= FLAP.width - FLAP.spacing) {
    const made = newStacks(last ? last.x + FLAP.spacing : FLAP.width, seed);
    seed = made.seed;
    stacks.push(made.stacks);
  }

  const next: FlapState = {
    y,
    fall: y === 0 ? 0 : fall,
    stacks,
    passed,
    distance: state.distance + moved,
    seed,
    flying: true,
    over: false,
  };
  // Some give, so brushing a stack's corner isn't a hit.
  const coco = inset(flapCocoBox(next), 7);
  const hit = stacks.some((each) => stackBoxes(each).some((box) => overlaps(coco, box)));
  return { ...next, over: hit || y + FLAP.coco.height >= FLAP.height };
}

export const COCO_FLAP: Game<FlapState, FlapCommand> = {
  width: FLAP.width,
  height: FLAP.height,
  start,
  step,
  score: (state) => state.passed,
  isOver: (state) => state.over,
};
