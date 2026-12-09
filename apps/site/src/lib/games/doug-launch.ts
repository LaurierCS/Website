/**
 * Doug Launch: pull Doug back in the slingshot and let go to bring the towers down on the bugs. A run opens with
 * Doug hopping up onto the slingshot from the grass beside it; presses and keys wait until he's on it. A bug is
 * out once something hits it hard enough (a hard landing counts) or it leaves the stage. Each level gives a few
 * shots; clearing one moves on to the next with a bonus for each shot left, and running out with bugs still
 * there ends the game.
 *
 * The stage is the game's window, and Doug and the pieces can break out of it: a high shot leaves through the top
 * and drops back in, and whatever goes off the side or the bottom falls away down the page (`escapees`). Each
 * time something crosses the window's edge, out or back in, it leaves a burst there, so it looks meant.
 *
 * The aiming, the turns and the score are here; how the towers fall is `doug-world.ts`, and the levels are
 * `doug-levels.ts`. A turn ends once Doug and everything he set moving has come to rest, or after a while.
 */
import {
  createLaunchWorld,
  type DougView,
  type LaunchWorld,
  offStage,
  PHYSICS,
  type ThingView,
} from './doug-world';
import { LEVELS, STAGE, type ThingKind } from './doug-levels';
import { type Box, type Game, type Point, STEP_MS } from './game';

export const LAUNCH = {
  ...STAGE,
  /**
   * Where Doug sits in the slingshot, and how far back it pulls: high enough that a full pull in any direction
   * stays above the ground, so a full-power shot can go at any angle.
   */
  anchor: { x: 120, y: 150 },
  maxPull: 90,
  /** How close to Doug a press has to start to grab him: anywhere around the slingshot. */
  reach: 110,
  /** Launch speed for each unit pulled back. */
  power: 7.4,
  gravity: PHYSICS.gravity,
  doug: PHYSICS.doug.radius * 2,
  /** The shortest turn, so a shot isn't over before it lands, and the longest, so a rocking tower can't stall. */
  turnMs: { least: 500, most: 7000 },
  points: { bug: 100, wood: 10, stone: 30, shotLeft: 50 },
  /** Steps something that fell out keeps falling before it's dropped, by when it's well down the page. */
  fallSteps: 150,
  /** Steps a burst at the window's edge lasts. */
  burstSteps: 24,
  /**
   * Doug getting onto the slingshot as a run starts: from the grass beside it, a small hop forward, then a jump up
   * onto it, taking `steps` in all, the first `hopShare` of them on the hop. Heights are how high each goes.
   */
  board: { steps: 48, from: { x: 56, y: STAGE.ground - PHYSICS.doug.radius }, hopShare: 0.35, hop: 18, jump: 60 },
} as const;

/** Something that left the window through the side or the bottom, falling away down the page. */
export type Escapee = Readonly<{
  /** Doug, or the id of the piece or bug. */
  id: number | 'doug';
  kind: ThingKind | 'doug';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  width: number;
  height: number;
  /** How worn it was as it left, so a cracked plank falls cracked. */
  wear: number;
  /** Steps since it left. */
  age: number;
}>;

/** Where something crossed the window's edge, out or back in: the spot on the edge and which way it was going. */
export type Burst = Readonly<{
  /** Counts up through the run, so each burst can scatter a little differently. */
  id: number;
  x: number;
  y: number;
  /** The way it was going, in radians (0 is right, a quarter turn is down). */
  heading: number;
  /** Whether it was Doug, who pops as he goes through. */
  doug: boolean;
  age: number;
}>;

export type Phase = 'aiming' | 'flying';

export type LaunchState = Readonly<{
  phase: Phase;
  /** Where Doug is pulled back to while aiming, or null while nobody holds him. */
  pull: Point | null;
  /** Steps left of Doug getting onto the slingshot; nothing he's told takes until it's 0. */
  boarding: number;
  /** Doug in flight, or sitting in the slingshot. */
  doug: DougView;
  /** Whether Doug has fallen out of the window this turn, so he's one of the `escapees` until the next. */
  dougOut: boolean;
  things: readonly ThingView[];
  escapees: readonly Escapee[];
  bursts: readonly Burst[];
  /** How many bursts there have been, for the next one's id. */
  burstCount: number;
  level: number;
  shotsLeft: number;
  /** How long the shot in flight has gone on. */
  turnMs: number;
  score: number;
  over: boolean;
  /** Whether the last level was cleared, for the game-over line. */
  won: boolean;
  /** The level's physics; each step moves it on. */
  world: LaunchWorld;
}>;

/**
 * Pressing on Doug to take hold of him, dragging him to a spot, letting go, or nudging the pull from the keyboard
 * and firing. Only a press takes hold, so a press that started the run, held on, can't grab him later.
 */
export type LaunchCommand =
  | Readonly<{ kind: 'grab'; at: Point }>
  | Readonly<{ kind: 'aim'; at: Point }>
  | Readonly<{ kind: 'nudge'; by: Point }>
  | Readonly<{ kind: 'release' }>;

const atRest: DougView = { x: LAUNCH.anchor.x, y: LAUNCH.anchor.y, vx: 0, vy: 0, angle: 0 };

/**
 * `pull` kept within the slingshot's reach of the anchor, in the same direction. The anchor sits high enough that
 * the whole reach is above the ground and inside the left edge.
 */
export function clampPull(pull: Point): Point {
  const dx = pull.x - LAUNCH.anchor.x;
  const dy = pull.y - LAUNCH.anchor.y;
  const length = Math.hypot(dx, dy);
  const scale = length <= LAUNCH.maxPull ? 1 : LAUNCH.maxPull / length;
  return { x: LAUNCH.anchor.x + dx * scale, y: LAUNCH.anchor.y + dy * scale };
}

/** Where Doug is `stepsLeft` steps before he's on the slingshot: a hop along the grass, then a jump up onto it. */
export function boardingAt(stepsLeft: number): Point {
  const { steps, from, hopShare, hop, jump } = LAUNCH.board;
  const done = 1 - stepsLeft / steps;
  // A parabola from 0 at the start of a leap, up to 1 halfway, back to 0 as it lands.
  const arc = (through: number) => 4 * through * (1 - through);
  const landing = { x: from.x + 14, y: from.y };
  if (done < hopShare) {
    const through = done / hopShare;
    return { x: from.x + (landing.x - from.x) * through, y: from.y - hop * arc(through) };
  }
  const through = (done - hopShare) / (1 - hopShare);
  return {
    x: landing.x + (LAUNCH.anchor.x - landing.x) * through,
    y: landing.y + (LAUNCH.anchor.y - landing.y) * through - jump * arc(through),
  };
}

export function dougBox(state: LaunchState): Box {
  const aiming = state.phase === 'aiming';
  const held = aiming && state.pull ? state.pull : state.doug;
  const where = aiming && state.boarding > 0 ? boardingAt(state.boarding) : held;
  const half = LAUNCH.doug / 2;
  return { x: where.x - half, y: where.y - half, width: LAUNCH.doug, height: LAUNCH.doug };
}

/** How many shots a level gives, or none past the last. */
export const shotsFor = (level: number) => LEVELS[level]?.shots ?? 0;

/** A level's world with its pieces as they start. */
function begin(level: number) {
  const found = LEVELS[level];
  if (!found) throw new Error(`Doug Launch has no level ${level}.`);
  const world = createLaunchWorld(found);
  return { world, things: world.things(), shotsLeft: found.shots, level };
}

/** A run from `level` on, with no score yet: the game starts at the first; tests start wherever they need. */
export function startAt(level: number): LaunchState {
  return {
    phase: 'aiming',
    pull: null,
    boarding: LAUNCH.board.steps,
    doug: atRest,
    dougOut: false,
    ...begin(level),
    escapees: [],
    bursts: [],
    burstCount: 0,
    turnMs: 0,
    score: 0,
    over: false,
    won: false,
  };
}

function fire(state: LaunchState, pull: Point): LaunchState {
  const velocity = { x: (LAUNCH.anchor.x - pull.x) * LAUNCH.power, y: (LAUNCH.anchor.y - pull.y) * LAUNCH.power };
  // A tiny pull is a slip, not a shot.
  if (Math.hypot(velocity.x, velocity.y) < 60) return { ...state, pull: null };
  state.world.launch(pull, velocity);
  return {
    ...state,
    phase: 'flying',
    pull: null,
    doug: { ...pull, vx: velocity.x, vy: velocity.y, angle: 0 },
    shotsLeft: state.shotsLeft - 1,
    turnMs: 0,
  };
}

function aim(state: LaunchState, command: LaunchCommand): LaunchState {
  if (state.phase !== 'aiming' || state.boarding > 0) return state;
  switch (command.kind) {
    case 'grab': {
      const near = Math.hypot(command.at.x - LAUNCH.anchor.x, command.at.y - LAUNCH.anchor.y) <= LAUNCH.reach;
      return near ? { ...state, pull: clampPull(command.at) } : state;
    }
    case 'aim':
      return state.pull ? { ...state, pull: clampPull(command.at) } : state;
    case 'nudge': {
      const from = state.pull ?? LAUNCH.anchor;
      return { ...state, pull: clampPull({ x: from.x + command.by.x, y: from.y + command.by.y }) };
    }
    case 'release':
      return state.pull ? fire(state, state.pull) : state;
  }
}

const pointsFor = (kind: ThingKind) => LAUNCH.points[kind];
const bugsLeft = (state: LaunchState) => state.things.some((thing) => thing.kind === 'bug' && thing.gone === null);

const inWindow = ({ x, y }: Point) => x >= 0 && x <= LAUNCH.width && y >= 0 && y <= LAUNCH.height;
const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

type Crossing = Omit<Burst, 'id' | 'age'>;

/** A burst where something going from `from` to `to` crossed the window's edge, or null if it didn't. */
function crossing(from: Point, to: Point, doug: boolean): Crossing | null {
  if (inWindow(from) === inWindow(to)) return null;
  // The end that's outside, brought back onto the edge: where it went through, whichever way it was going.
  const outside = inWindow(from) ? to : from;
  return {
    x: clamp(outside.x, 0, LAUNCH.width),
    y: clamp(outside.y, 0, LAUNCH.height),
    heading: Math.atan2(to.y - from.y, to.x - from.x),
    doug,
  };
}

/** Something falling away down the page, one step on. */
function fall(escapee: Escapee): Escapee {
  const seconds = STEP_MS / 1000;
  const vy = escapee.vy + LAUNCH.gravity * seconds;
  return {
    ...escapee,
    x: escapee.x + escapee.vx * seconds,
    y: escapee.y + vy * seconds,
    vy,
    angle: escapee.angle + escapee.spin * seconds,
    age: escapee.age + 1,
  };
}

const thingEscapes = (view: ThingView): Escapee => ({ ...view, age: 0 });

function dougEscapes(doug: DougView): Escapee {
  // He rolls the way he's going as he falls.
  const spin = clamp(doug.vx / PHYSICS.doug.radius, -PHYSICS.doug.maxSpin, PHYSICS.doug.maxSpin);
  return { ...doug, id: 'doug', kind: 'doug', spin, width: LAUNCH.doug, height: LAUNCH.doug, wear: 0, age: 0 };
}

/** The world one step on, with what broke in it scored, and what broke out of the window falling away. */
function simulate(state: LaunchState): LaunchState {
  const { knocked, left } = state.world.step();
  const score = knocked.reduce((sum, kind) => sum + pointsFor(kind), state.score);
  const flying = state.phase === 'flying';
  const turnMs = flying ? state.turnMs + STEP_MS : 0;
  const things = state.world.things();

  const crossed: Crossing[] = [];
  const before = new Map(state.things.map((view) => [view.id, view]));
  for (const view of things) {
    const was = before.get(view.id);
    const burst = was && view.gone === null ? crossing(was, view, false) : null;
    if (burst) crossed.push(burst);
  }

  const escapees = [...state.escapees.map(fall), ...left.map(thingEscapes)];
  let dougOut = flying && state.dougOut;
  const doug = flying ? (state.world.doug() ?? state.doug) : atRest;
  if (flying && !dougOut) {
    const burst = crossing(state.doug, doug, true);
    if (burst) crossed.push(burst);
    // Gone off the side or the bottom, he falls away down the page; through the top, he comes back down.
    if (offStage(doug)) {
      escapees.push(dougEscapes(doug));
      state.world.dropDoug();
      dougOut = true;
    }
  }

  const bursts = [
    ...state.bursts.map((burst) => ({ ...burst, age: burst.age + 1 })),
    ...crossed.map((burst, index) => ({ ...burst, id: state.burstCount + index, age: 0 })),
  ];
  return {
    ...state,
    things,
    doug,
    dougOut,
    escapees: escapees.filter((escapee) => escapee.age < LAUNCH.fallSteps),
    bursts: bursts.filter((burst) => burst.age < LAUNCH.burstSteps),
    burstCount: state.burstCount + crossed.length,
    score,
    turnMs,
  };
}

function turnDone(state: LaunchState): boolean {
  if (state.turnMs >= LAUNCH.turnMs.most) return true;
  return state.turnMs >= LAUNCH.turnMs.least && state.world.quiet();
}

function nextTurn(state: LaunchState): LaunchState {
  state.world.dropDoug();
  const waiting: LaunchState = { ...state, phase: 'aiming', doug: atRest, turnMs: 0 };
  if (!bugsLeft(state)) {
    const score = state.score + state.shotsLeft * LAUNCH.points.shotLeft;
    const level = state.level + 1;
    if (level >= LEVELS.length) return { ...waiting, score, over: true, won: true };
    return { ...waiting, ...begin(level), score };
  }
  if (state.shotsLeft === 0) return { ...waiting, over: true };
  return waiting;
}

function step(state: LaunchState, commands: readonly LaunchCommand[]): LaunchState {
  if (state.over) return state;
  // While he's getting on, what he's told is dropped, not saved up for when he lands.
  const told = state.boarding > 0 ? { ...state, boarding: state.boarding - 1 } : commands.reduce(aim, state);
  const moved = simulate(told);
  return moved.phase === 'flying' && turnDone(moved) ? nextTurn(moved) : moved;
}

export const DOUG_LAUNCH: Game<LaunchState, LaunchCommand> = {
  width: LAUNCH.width,
  height: LAUNCH.height,
  start: () => startAt(0),
  step,
  score: (state) => state.score,
  isOver: (state) => state.over,
};
