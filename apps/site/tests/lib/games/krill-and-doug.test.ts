import { describe, expect, it } from 'vitest';
import {
  boardingAt,
  type Burst,
  clampPull,
  DOUG_LAUNCH,
  dougBox,
  LAUNCH,
  type LaunchState,
  shotsFor,
  startAt,
} from '../../../src/lib/games/doug-launch';
import type { Game } from '../../../src/lib/games/game';
import {
  CROSSING,
  type CrossingState,
  KRILL_CROSSING,
  laneAt,
  laneThings,
} from '../../../src/lib/games/krill-crossing';

function run<S, C>(game: Game<S, C>, state: S, steps: number): S {
  let now = state;
  for (let i = 0; i < steps; i += 1) now = game.step(now, []);
  return now;
}

/** A seed and the first row above the safe ones that has `kind` for it. */
function rowOf(kind: 'road' | 'water' | 'grass'): Readonly<{ seed: number; row: number }> {
  for (let seed = 1; seed < 50; seed += 1) {
    for (let row = CROSSING.safeRows; row < 40; row += 1) if (laneAt(seed, row).kind === kind) return { seed, row };
  }
  throw new Error(`No ${kind} lane found.`);
}

describe('Krill Crossing', () => {
  it('starts on grass, and builds the same lanes from the same seed', () => {
    expect(laneAt(3, 0).kind).toBe('grass');
    expect(laneAt(3, 1).kind).toBe('grass');
    expect(laneAt(3, 12)).toEqual(laneAt(3, 12));
  });

  it('hops a square at a time, scoring the furthest row', () => {
    const start = KRILL_CROSSING.start(1);
    const moved = KRILL_CROSSING.step(start, ['up', 'left']);
    expect(moved.row).toBe(1);
    expect(moved.x).toBe(start.x - CROSSING.cell);
    expect(KRILL_CROSSING.score(KRILL_CROSSING.step(moved, ['down']))).toBe(1);
  });

  it('remembers where a hop started, for drawing him on the way, and glides the view up after him', () => {
    let state = KRILL_CROSSING.start(1);
    state = KRILL_CROSSING.step(state, ['up']);
    expect(state.hopFrom).toEqual({ x: KRILL_CROSSING.start(1).x, row: 0 });
    expect(state.sinceHop).toBe(0);
    expect(KRILL_CROSSING.step(state, []).sinceHop).toBeCloseTo(1000 / 60);
    // Far enough up that the view has to follow: it moves part of the way each step, never past where it's going.
    const high = KRILL_CROSSING.step({ ...state, row: 5 }, []);
    expect(high.view).toBeGreaterThan(0);
    expect(high.view).toBeLessThan(high.camera);
    expect(run(KRILL_CROSSING, high, 120).view).toBeCloseTo(high.camera, 1);
  });

  it("never backs off the bottom of the screen or the sides", () => {
    const start: CrossingState = { ...KRILL_CROSSING.start(1), x: 0 };
    const tried = KRILL_CROSSING.step(start, ['down', 'left']);
    expect(tried.row).toBe(0);
    expect(tried.x).toBe(0);
  });

  it('knocks him down under a bike or the shuttle, then ends the run once he has gone down', () => {
    const { seed, row } = rowOf('road');
    const lane = laneAt(seed, row);
    const thing = laneThings(lane, KRILL_CROSSING.start(seed).ms + 1000 / 60)[0];
    if (!thing) throw new Error('The road is empty.');
    const state: CrossingState = { ...KRILL_CROSSING.start(seed), row, camera: row - 2, x: thing.x };
    const hit = KRILL_CROSSING.step(state, []);
    expect(hit.dead).toEqual({ cause: 'road', since: 0 });
    expect(KRILL_CROSSING.isOver(hit)).toBe(false);

    // Going down, the world keeps moving and keys do nothing.
    const falling = KRILL_CROSSING.step(hit, ['up', 'left']);
    expect(falling.row).toBe(hit.row);
    expect(falling.x).toBe(hit.x);
    expect(falling.ms).toBeGreaterThan(hit.ms);
    expect(falling.over).toBe(false);
    // One step over the time, since sixty steps of a sixtieth of a second don't add up to exactly a second.
    const steps = Math.ceil(CROSSING.deathMs / (1000 / 60)) + 1;
    expect(run(KRILL_CROSSING, hit, steps - 2).over).toBe(false);
    expect(run(KRILL_CROSSING, hit, steps).over).toBe(true);
  });

  it('brings things round again only once they are wholly off the screen', () => {
    for (const kind of ['road', 'water'] as const) {
      const lane = laneAt(rowOf(kind).seed, rowOf(kind).row);
      let before = laneThings(lane, 0);
      for (let ms = 10; ms < 60_000; ms += 10) {
        const now = laneThings(lane, ms);
        now.forEach((thing, index) => {
          const was = before[index];
          if (!was || Math.abs(thing.x - was.x) < CROSSING.width) return;
          // It jumped from one side to the other: out of sight both before and after, give or take how far it
          // moved in the 10 ms between looks (under 2 units at the fastest).
          for (const each of [was, thing]) {
            expect(each.x >= CROSSING.width - 2 || each.x + each.width <= 2).toBe(true);
          }
        });
        before = now;
      }
    }
  });

  it('sinks him in the slush, and rides the ice', () => {
    const { seed, row } = rowOf('water');
    const lane = laneAt(seed, row);
    const ice = laneThings(lane, 1000 / 60).find((thing) => thing.x > 0 && thing.x + thing.width < CROSSING.width);
    const start: CrossingState = { ...KRILL_CROSSING.start(seed), row, camera: row - 2 };
    if (ice) {
      const riding = KRILL_CROSSING.step({ ...start, x: ice.x + ice.width / 2 - CROSSING.cell / 2 }, []);
      expect(riding.over).toBe(false);
      expect(riding.x).not.toBe(ice.x + ice.width / 2 - CROSSING.cell / 2);
    }
    const things = laneThings(lane, 1000 / 60);
    const open = [...Array(CROSSING.width / CROSSING.cell).keys()]
      .map((column) => column * CROSSING.cell)
      .find((x) => {
        const middle = x + CROSSING.cell / 2;
        return things.every((thing) => middle <= thing.x || middle >= thing.x + thing.width);
      });
    if (open === undefined) throw new Error('The slush is all ice.');
    expect(KRILL_CROSSING.step({ ...start, x: open }, []).dead?.cause).toBe('water');
  });
});

/** A run with Doug already on the slingshot. */
const aboard = (): LaunchState => ({ ...DOUG_LAUNCH.start(0), boarding: 0 });

/** Doug pulled straight back by `by`, then let go. */
function shoot(state: LaunchState, by: Readonly<{ x: number; y: number }>): LaunchState {
  const { anchor } = LAUNCH;
  const pulled = DOUG_LAUNCH.step(state, [
    { kind: 'grab', at: anchor },
    { kind: 'aim', at: { x: anchor.x - by.x, y: anchor.y + by.y } },
  ]);
  return DOUG_LAUNCH.step(pulled, [{ kind: 'release' }]);
}

/** Doug pulled back the full reach, `degrees` below straight back (90 is straight down), then let go. */
const fullShot = (degrees: number) => {
  const turn = (degrees * Math.PI) / 180;
  return shoot(aboard(), { x: Math.cos(turn) * LAUNCH.maxPull, y: Math.sin(turn) * LAUNCH.maxPull });
};

/** `state` run on `steps` steps, with every burst that appeared on the way, each as it first was. */
function runWithBursts(state: LaunchState, steps: number): Readonly<{ state: LaunchState; bursts: Burst[] }> {
  const bursts: Burst[] = [];
  let now = state;
  for (let step = 0; step < steps; step += 1) {
    now = DOUG_LAUNCH.step(now, []);
    bursts.push(...now.bursts.filter((burst) => burst.age === 0));
  }
  return { state: now, bursts };
}

describe('Doug Launch', () => {
  it('hops Doug onto the slingshot as a run starts, from the grass, ignoring presses until he is on', () => {
    const start = DOUG_LAUNCH.start(0);
    expect(boardingAt(LAUNCH.board.steps)).toEqual(LAUNCH.board.from);
    expect(boardingAt(0)).toEqual(LAUNCH.anchor);
    // Halfway up the jump he's above both the grass and the slingshot.
    const share = LAUNCH.board.hopShare;
    expect(boardingAt(LAUNCH.board.steps * (1 - share) * 0.5).y).toBeLessThan(LAUNCH.anchor.y);
    const box = dougBox(start);
    expect(box.y + box.height / 2).toBe(LAUNCH.board.from.y);

    // The press that started the run, still held and dragged, doesn't take hold of him, then or once he's on.
    let state = DOUG_LAUNCH.step(start, [{ kind: 'grab', at: LAUNCH.anchor }]);
    expect(state.pull).toBeNull();
    state = run(DOUG_LAUNCH, state, LAUNCH.board.steps);
    expect(state.boarding).toBe(0);
    expect(dougBox(state).x + LAUNCH.doug / 2).toBe(LAUNCH.anchor.x);
    expect(DOUG_LAUNCH.step(state, [{ kind: 'aim', at: { x: 80, y: 190 } }]).pull).toBeNull();
    expect(DOUG_LAUNCH.step(state, [{ kind: 'nudge', by: { x: -6, y: 0 } }]).pull).not.toBeNull();
  });

  it('grabs Doug only near the slingshot, and keeps the pull within reach', () => {
    const start = aboard();
    expect(DOUG_LAUNCH.step(start, [{ kind: 'grab', at: { x: 600, y: 50 } }]).pull).toBeNull();
    const pulled = DOUG_LAUNCH.step(start, [
      { kind: 'grab', at: LAUNCH.anchor },
      { kind: 'aim', at: { x: -500, y: 900 } },
    ]);
    const pull = pulled.pull;
    if (!pull) throw new Error('Doug was not grabbed.');
    expect(Math.hypot(pull.x - LAUNCH.anchor.x, pull.y - LAUNCH.anchor.y)).toBeLessThanOrEqual(LAUNCH.maxPull);
  });

  it('keeps the whole reach above the ground and inside the stage, so any direction pulls the full way', () => {
    const half = LAUNCH.doug / 2;
    for (let degrees = 0; degrees < 360; degrees += 15) {
      const turn = (degrees * Math.PI) / 180;
      const far = { x: LAUNCH.anchor.x + Math.cos(turn) * 500, y: LAUNCH.anchor.y + Math.sin(turn) * 500 };
      const pull = clampPull(far);
      expect(Math.hypot(pull.x - LAUNCH.anchor.x, pull.y - LAUNCH.anchor.y)).toBeCloseTo(LAUNCH.maxPull);
      expect(Math.atan2(pull.y - LAUNCH.anchor.y, pull.x - LAUNCH.anchor.x)).toBeCloseTo(Math.atan2(
        far.y - LAUNCH.anchor.y,
        far.x - LAUNCH.anchor.x,
      ));
      expect(pull.y + half).toBeLessThanOrEqual(LAUNCH.ground);
      expect(pull.x - half).toBeGreaterThanOrEqual(0);
    }
    // A pull within reach stays where it is.
    expect(clampPull({ x: LAUNCH.anchor.x - 30, y: LAUNCH.anchor.y + 20 })).toEqual({
      x: LAUNCH.anchor.x - 30,
      y: LAUNCH.anchor.y + 20,
    });
  });

  it('still flies up and forward when let go from the lowest pull', () => {
    const flying = shoot(aboard(), { x: 60, y: 200 });
    expect(flying.phase).toBe('flying');
    expect(flying.doug.vx).toBeGreaterThan(0);
    expect(flying.doug.vy).toBeLessThan(0);
    expect(flying.doug.y + LAUNCH.doug / 2).toBeLessThanOrEqual(LAUNCH.ground);
  });

  it('fires a full-power shot at the angle aimed, from a steep lob to a flat drive', () => {
    for (const degrees of [0, 30, 60, 80]) {
      const { doug } = fullShot(degrees);
      const speed = LAUNCH.maxPull * LAUNCH.power;
      // One step of gravity has already bent it a little.
      expect(Math.atan2(-doug.vy, doug.vx)).toBeCloseTo((degrees * Math.PI) / 180, 1);
      expect(Math.abs(Math.hypot(doug.vx, doug.vy) - speed) / speed).toBeLessThan(0.03);
    }
  });

  it('lets a high shot out through the top of the window and back in, with a burst each way', () => {
    let { state, bursts } = runWithBursts(fullShot(85), 40);
    expect(state.doug.y).toBeLessThan(0);
    expect(state.dougOut).toBe(false);
    expect(bursts).toHaveLength(1);
    expect(bursts[0]).toMatchObject({ y: 0, doug: true });
    expect(Math.sin(bursts[0]?.heading ?? 0)).toBeLessThan(0);

    ({ state, bursts } = runWithBursts(state, 40));
    expect(state.doug.y).toBeGreaterThan(0);
    expect(bursts).toHaveLength(1);
    expect(bursts[0]).toMatchObject({ y: 0, doug: true });
    expect(Math.sin(bursts[0]?.heading ?? 0)).toBeGreaterThan(0);
  });

  it('drops Doug out of the side of the window to fall away, then lets him go once he is long gone', () => {
    const start = startAt(0);
    start.world.launch({ x: LAUNCH.width - 40, y: 60 }, { x: 500, y: 0 });
    const doug = { ...start.doug, x: LAUNCH.width - 40, y: 60 };
    const flying: LaunchState = { ...start, phase: 'flying', doug };
    const { state, bursts } = runWithBursts(flying, 12);
    expect(state.dougOut).toBe(true);
    expect(state.world.doug()).toBeNull();
    expect(state.escapees).toMatchObject([{ id: 'doug', kind: 'doug' }]);
    expect(bursts).toMatchObject([{ x: LAUNCH.width, doug: true }]);

    const later = run(DOUG_LAUNCH, state, LAUNCH.fallSteps);
    expect(later.escapees).toEqual([]);
  });

  it('keeps what fell out falling, faster each step, until it is dropped', () => {
    const start = startAt(0);
    const fallen = { id: 99, kind: 'wood', x: LAUNCH.width + 50, y: 200, vx: 100, vy: 0, angle: 0, spin: 2 };
    const falling: LaunchState = {
      ...start,
      escapees: [{ ...fallen, kind: 'wood', width: 10, height: 60, wear: 0, age: 0 }],
    };
    const once = DOUG_LAUNCH.step(falling, []).escapees[0];
    const twice = run(DOUG_LAUNCH, falling, 2).escapees[0];
    if (!once || !twice) throw new Error('It was dropped too soon.');
    expect(once.vy).toBeGreaterThan(0);
    expect(twice.y - once.y).toBeGreaterThan(once.y - fallen.y);
    expect(twice.x).toBeGreaterThan(once.x);
    expect(twice.angle).toBeGreaterThan(once.angle);
    expect(run(DOUG_LAUNCH, falling, LAUNCH.fallSteps).escapees).toEqual([]);
  });

  it('treats a tiny pull as a slip, not a shot', () => {
    const slipped = shoot(aboard(), { x: 2, y: 0 });
    expect(slipped.phase).toBe('aiming');
    expect(slipped.shotsLeft).toBe(shotsFor(0));
  });

  it('flies once let go, using up a shot, then waits for the next once everything settles', () => {
    const flying = shoot(aboard(), { x: 60, y: 10 });
    expect(flying.phase).toBe('flying');
    expect(flying.shotsLeft).toBe(shotsFor(0) - 1);
    const turnSteps = Math.ceil(LAUNCH.turnMs.most / (1000 / 60)) + 1;
    expect(run(DOUG_LAUNCH, flying, turnSteps).phase).toBe('aiming');
  });

  it('knocks out a bug Doug hits head on, and moves on with a bonus for the shots left', () => {
    const start = startAt(0);
    const target = start.things.find((thing) => thing.kind === 'bug');
    if (!target) throw new Error('The first level has no bug.');
    // Settled first, then Doug sent straight at the bug from close by.
    const settled = run(DOUG_LAUNCH, start, 40);
    settled.world.launch({ x: target.x - 60, y: target.y }, { x: 600, y: 0 });
    const after = run(DOUG_LAUNCH, { ...settled, phase: 'flying', shotsLeft: 2 }, 500);
    expect(after.level).toBe(1);
    expect(after.score).toBeGreaterThanOrEqual(LAUNCH.points.bug + 2 * LAUNCH.points.shotLeft);
    expect(after.shotsLeft).toBe(shotsFor(1));
  });

  it('ends once the shots are gone with bugs still standing', () => {
    const lastShot: LaunchState = { ...aboard(), shotsLeft: 1 };
    const missed = run(DOUG_LAUNCH, shoot(lastShot, { x: 80, y: -80 }), 900);
    expect(DOUG_LAUNCH.isOver(missed)).toBe(true);
    expect(missed.won).toBe(false);
  });
});
