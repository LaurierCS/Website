/**
 * Krill Crossing: Krill hops across campus one square at a time, over grass, across roads with bikes and the
 * shuttle on them, and over slush on floating ice. A bike or the shuttle knocks him down, and so does the slush
 * without ice under him; ice carries him with it, and off the edge sinks him too. He goes down over a moment
 * (`dead`, while the world keeps moving and keys do nothing), then the run is over. The score is the furthest row.
 *
 * Every lane is worked out from the seed and its row, and everything on a lane from the time, so the world needs
 * nothing stored but Krill, the clock and the furthest row.
 */
import { between, type Game, roll, STEP_MS } from './game';

export const CROSSING = {
  width: 720,
  height: 300,
  cell: 40,
  /** Rows kept on screen below Krill as he goes up. */
  rowsBehind: 2,
  /** The first rows are grass, to start on. */
  safeRows: 2,
  /** How long a hop takes to show, in milliseconds. He lands at once; the drawing catches up. */
  hopMs: 120,
  /** How quickly the view glides up after him, each second (1 would be all the way at once). */
  follow: 8,
  /** How long he takes to go down, in milliseconds, before the run is over. */
  deathMs: 700,
  /** The longest thing on a lane, in squares: things go this far past each edge before coming round again. */
  longest: 3,
} as const;

export type LaneKind = 'grass' | 'road' | 'water';

/** A lane and what moves along it: each thing's length in squares, how fast it goes and which way. */
export type Lane = Readonly<{
  kind: LaneKind;
  /** 1 to the right, -1 to the left. */
  direction: 1 | -1;
  speed: number;
  lengths: readonly number[];
  offset: number;
}>;

export type CrossingState = Readonly<{
  /** Krill's left edge, in world units, and his row (0 is where he starts, up is higher). */
  x: number;
  row: number;
  /** The lowest row kept on screen. */
  camera: number;
  /** The lowest row the view shows, gliding after `camera` rather than jumping, so the world is easy to follow. */
  view: number;
  /** Where his last hop started, and how long ago, so the drawing shows him on the way. */
  hopFrom: Readonly<{ x: number; row: number }>;
  sinceHop: number;
  /** How he went down and how long ago, once he has; the run is over once that has played out. */
  dead: Readonly<{ cause: DeathCause; since: number }> | null;
  furthest: number;
  /** Time since the start, which places everything on every lane. */
  ms: number;
  seed: number;
  over: boolean;
}>;

export type CrossingCommand = 'up' | 'down' | 'left' | 'right';

/** How he went down: knocked over on a road, or into the slush. */
export type DeathCause = 'road' | 'water';

const dt = STEP_MS / 1000;
const { cell, width } = CROSSING;
// Things leave one side and come back on the other after this far, so a lane never runs out. They go the length
// of the longest thing past each edge first, so one is always wholly out of sight when it comes round.
const PAST_EDGE = cell * CROSSING.longest;
const LOOP = width + PAST_EDGE * 2;

/** The lane at `row`, the same every time for the same seed. */
export function laneAt(seed: number, row: number): Lane {
  const pick = roll(seed ^ Math.imul(row + 1, 0x9e3779b1));
  const direction = roll(pick.seed);
  const pace = roll(direction.seed);
  const offset = roll(pace.seed);
  const way: 1 | -1 = direction.value < 0.5 ? 1 : -1;
  if (row < CROSSING.safeRows || pick.value >= 0.75) {
    return { kind: 'grass', direction: way, speed: 0, lengths: [], offset: 0 };
  }
  const start = offset.value * LOOP;
  if (pick.value < 0.42) {
    // A road: bikes are quick, the shuttle is long and slower.
    const shuttle = pace.value < 0.4;
    return {
      kind: 'road',
      direction: way,
      speed: shuttle ? between(pace.value, 60, 90) : between(pace.value, 110, 170),
      lengths: shuttle ? [2, 2] : [1, 1, 1],
      offset: start,
    };
  }
  return { kind: 'water', direction: way, speed: between(pace.value, 40, 75), lengths: [3, 2, 3], offset: start };
}

/** Where each thing on `lane` is at `ms`: its left edge and its width, in world units. */
export function laneThings(lane: Lane, ms: number): readonly Readonly<{ x: number; width: number }>[] {
  const travelled = lane.offset + lane.direction * lane.speed * (ms / 1000);
  return lane.lengths.map((length, index) => {
    const along = (((travelled + (index * LOOP) / lane.lengths.length) % LOOP) + LOOP) % LOOP;
    return { x: along - PAST_EDGE, width: length * cell };
  });
}

/**
 * Whether Krill touches something on `lane`: on a road, whether a bike or the shuttle is in his square (with a
 * little give each side, so brushing past isn't a hit); on the slush, whether his middle is on the ice.
 */
function touching(lane: Lane, ms: number, x: number): boolean {
  const things = laneThings(lane, ms);
  if (lane.kind === 'road') {
    const give = cell * 0.2;
    return things.some((thing) => x + give < thing.x + thing.width && x + cell - give > thing.x);
  }
  const middle = x + cell / 2;
  return things.some((thing) => middle > thing.x && middle < thing.x + thing.width);
}

function start(seed: number): CrossingState {
  const x = Math.round(width / cell / 2) * cell;
  return {
    x,
    row: 0,
    camera: 0,
    view: 0,
    hopFrom: { x, row: 0 },
    sinceHop: Number.POSITIVE_INFINITY,
    dead: null,
    furthest: 0,
    ms: 0,
    seed,
    over: false,
  };
}

function hop(state: CrossingState, command: CrossingCommand): CrossingState {
  switch (command) {
    case 'up':
      return { ...state, row: state.row + 1 };
    case 'down':
      // Never back off the bottom of the screen.
      return state.row - 1 < state.camera ? state : { ...state, row: state.row - 1 };
    case 'left':
      return { ...state, x: Math.max(0, state.x - cell) };
    case 'right':
      return { ...state, x: Math.min(width - cell, state.x + cell) };
  }
}

/** Going down: the world keeps moving round him and keys do nothing, until it has played out. */
function goingDown(state: CrossingState, dead: NonNullable<CrossingState['dead']>): CrossingState {
  const since = dead.since + STEP_MS;
  const view = state.view + (state.camera - state.view) * Math.min(1, CROSSING.follow * dt);
  return {
    ...state,
    ms: state.ms + STEP_MS,
    view,
    sinceHop: state.sinceHop + STEP_MS,
    dead: { ...dead, since },
    over: since >= CROSSING.deathMs,
  };
}

function step(state: CrossingState, commands: readonly CrossingCommand[]): CrossingState {
  if (state.over) return state;
  if (state.dead) return goingDown(state, state.dead);
  const moved = commands.reduce(hop, state);
  const ms = state.ms + STEP_MS;
  const lane = laneAt(state.seed, moved.row);
  const touches = touching(lane, ms, moved.x);

  let { x } = moved;
  let dead: CrossingState['dead'] = null;
  if (lane.kind === 'road' && touches) dead = { cause: 'road', since: 0 };
  if (lane.kind === 'water') {
    if (touches) x += lane.direction * lane.speed * dt;
    if (!touches || x < -cell / 2 || x > width - cell / 2) dead = { cause: 'water', since: 0 };
  }
  const furthest = Math.max(state.furthest, moved.row);
  const camera = Math.max(state.camera, moved.row - CROSSING.rowsBehind);
  const view = state.view + (camera - state.view) * Math.min(1, CROSSING.follow * dt);
  const hopped = moved.row !== state.row || moved.x !== state.x;
  const hopFrom = hopped ? { x: state.x, row: state.row } : state.hopFrom;
  const sinceHop = hopped ? 0 : state.sinceHop + STEP_MS;
  return { ...moved, x, ms, furthest, camera, view, hopFrom, sinceHop, dead, over: false };
}

export const KRILL_CROSSING: Game<CrossingState, CrossingCommand> = {
  width: CROSSING.width,
  height: CROSSING.height,
  start,
  step,
  score: (state) => state.furthest,
  isOver: (state) => state.over,
};
