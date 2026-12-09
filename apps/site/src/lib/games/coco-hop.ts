/**
 * Coco Hop: Coco runs along a dashed line of code, hopping over the brackets and semicolons coming at her and,
 * once she's gone far enough, ducking under comments floating at head height. A hop only goes from the ground;
 * ducking is held, and ducking in the air drops her straight back down. The run speeds up the further she gets,
 * and the score is how far she ran.
 */
import { type Box, between, type Game, inset, overlaps, roll, STEP_MS } from './game';

export const HOP = {
  width: 720,
  height: 300,
  ground: 250,
  /** Coco's box, and where she runs; ducking, she's lower and longer. */
  coco: { x: 80, width: 40, height: 40 },
  duck: { width: 48, height: 22 },
  gravity: 2600,
  hopSpeed: 820,
  /** How fast ducking in the air pulls her down. */
  dropSpeed: 1100,
  startSpeed: 380,
  /** How much faster the run gets each second. */
  speedUp: 16,
  topSpeed: 900,
  /** How far she runs before comments start floating at her (300 points). */
  commentsFrom: 300 * 12,
  /**
   * How long a hop pressed just before landing is kept, in milliseconds, so it hops the moment she lands instead
   * of being lost.
   */
  bufferMs: 140,
  /** The space between obstacles, in seconds of running, so it keeps up as the run speeds up. */
  gapSeconds: [0.85, 1.7],
  /** Distance run per point. */
  perPoint: 12,
} as const;

/**
 * What comes at her: what it reads as, its size and how high it floats. Things on the ground are hopped over; a
 * comment floats at one of its heights: low enough that a standing Coco runs into it, so she ducks (or hops it),
 * or high enough to run under but not to hop into.
 */
export const OBSTACLE_KINDS = {
  braces: { text: '{}', width: 30, height: 40, floats: [0] },
  semicolon: { text: ';', width: 16, height: 34, floats: [0] },
  tag: { text: '</>', width: 48, height: 32, floats: [0] },
  comment: { text: '//', width: 40, height: 30, floats: [18, 46] },
} as const;
export type ObstacleKind = keyof typeof OBSTACLE_KINDS;
const GROUND_KINDS: readonly ObstacleKind[] = ['braces', 'semicolon', 'tag'];
const ALL_KINDS: readonly ObstacleKind[] = [...GROUND_KINDS, 'comment'];

/** One thing coming at her: `float` is how far its bottom is above the ground. */
export type Obstacle = Readonly<{ kind: ObstacleKind; x: number; float: number }>;

export type HopState = Readonly<{
  /** How high Coco's feet are above the ground, and how fast she is rising (down is negative). */
  lift: number;
  rise: number;
  /** Whether duck is held down. */
  ducking: boolean;
  speed: number;
  distance: number;
  obstacles: readonly Obstacle[];
  /** How far until the next obstacle comes on. */
  nextIn: number;
  /** How much longer a hop pressed in the air is kept, in milliseconds. */
  buffered: number;
  /** Milliseconds since she last landed, for the puff of dust under her. */
  sinceLanding: number;
  seed: number;
  over: boolean;
}>;

/** Hop, start ducking (the key or a swipe held down), or stop ducking (let go). */
export type HopCommand = 'hop' | 'duck' | 'stand';

const dt = STEP_MS / 1000;

/** Whether she's crouched low: ducking with her feet on the ground. */
export const isLow = (state: HopState) => state.ducking && state.lift === 0;

export function cocoBox(state: HopState): Box {
  const { coco, ground } = HOP;
  const { width, height } = isLow(state) ? HOP.duck : coco;
  return { x: coco.x, y: ground - height - state.lift, width, height };
}

export function obstacleBox(obstacle: Obstacle): Box {
  const { width, height } = OBSTACLE_KINDS[obstacle.kind];
  return { x: obstacle.x, y: HOP.ground - obstacle.float - height, width, height };
}

function start(seed: number): HopState {
  return {
    lift: 0,
    rise: 0,
    ducking: false,
    speed: HOP.startSpeed,
    distance: 0,
    obstacles: [],
    nextIn: HOP.width * 0.6,
    buffered: 0,
    sinceLanding: Number.POSITIVE_INFINITY,
    seed,
    over: false,
  };
}

function step(state: HopState, commands: readonly HopCommand[]): HopState {
  if (state.over) return state;
  const onGround = state.lift <= 0;
  // The last of duck and stand this step is what's held.
  const held = commands.findLast((command) => command !== 'hop');
  const ducking = held === undefined ? state.ducking : held === 'duck';
  const pressed = commands.includes('hop');
  // She can't hop out of a crouch; letting go first stands her up.
  const hops = onGround && !ducking && (pressed || state.buffered > 0);
  const falling = state.rise - HOP.gravity * dt;
  const rise = hops ? HOP.hopSpeed : onGround ? 0 : ducking ? Math.min(falling, -HOP.dropSpeed) : falling;
  const lift = Math.max(0, state.lift + rise * dt);
  // A press in the air is kept for a moment; one that hopped, or a kept one that ran out, is used up.
  const buffered = hops ? 0 : pressed ? HOP.bufferMs : Math.max(0, state.buffered - STEP_MS);
  const landed = !onGround && lift === 0;
  const moved = state.speed * dt;

  let { seed } = state;
  let nextIn = state.nextIn - moved;
  const obstacles = state.obstacles
    .map((obstacle) => ({ ...obstacle, x: obstacle.x - moved }))
    .filter((obstacle) => obstacle.x + OBSTACLE_KINDS[obstacle.kind].width > 0);
  if (nextIn <= 0) {
    const kindRoll = roll(seed);
    const heightRoll = roll(kindRoll.seed);
    const gap = roll(heightRoll.seed);
    seed = gap.seed;
    const kinds = state.distance >= HOP.commentsFrom ? ALL_KINDS : GROUND_KINDS;
    const kind = kinds[Math.floor(kindRoll.value * kinds.length)] ?? 'braces';
    const { floats } = OBSTACLE_KINDS[kind];
    const float = floats[Math.floor(heightRoll.value * floats.length)] ?? 0;
    obstacles.push({ kind, x: HOP.width, float });
    nextIn = between(gap.value, HOP.gapSeconds[0], HOP.gapSeconds[1]) * state.speed;
  }

  const next: HopState = {
    lift,
    rise: lift === 0 ? 0 : rise,
    ducking,
    speed: Math.min(HOP.topSpeed, state.speed + HOP.speedUp * dt),
    distance: state.distance + moved,
    obstacles,
    nextIn,
    buffered,
    sinceLanding: landed ? 0 : state.sinceLanding + STEP_MS,
    seed,
    over: false,
  };
  // Some give, so a hop that only just clears one counts and a near miss isn't a hit.
  const coco = inset(cocoBox(next), 8);
  return { ...next, over: obstacles.some((obstacle) => overlaps(coco, inset(obstacleBox(obstacle), 3))) };
}

export const COCO_HOP: Game<HopState, HopCommand> = {
  width: HOP.width,
  height: HOP.height,
  start,
  step,
  score: (state) => Math.floor(state.distance / HOP.perPoint),
  isOver: (state) => state.over,
};
