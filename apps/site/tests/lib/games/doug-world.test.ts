import { describe, expect, it } from 'vitest';
import { type Level, LEVELS, STAGE, type ThingKind } from '../../../src/lib/games/doug-levels';
import { createLaunchWorld, type LaunchWorld, PHYSICS } from '../../../src/lib/games/doug-world';

/** `world` moved on `steps` steps, and everything that broke or was knocked out on the way. */
function stepFor(world: LaunchWorld, steps: number): readonly ThingKind[] {
  const knocked: ThingKind[] = [];
  for (let step = 0; step < steps; step += 1) knocked.push(...world.step().knocked);
  return knocked;
}

const post = (kind: 'wood' | 'stone'): Level => ({
  shots: 1,
  things: [{ kind, x: 400, y: STAGE.ground - 60, width: 10, height: 60 }],
});

describe('Doug Launch levels', () => {
  it('has fifteen, each with bugs to knock out and at least three shots', () => {
    expect(LEVELS).toHaveLength(15);
    for (const level of LEVELS) {
      expect(level.things.some((thing) => thing.kind === 'bug')).toBe(true);
      expect(level.shots).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps every piece on the stage, past the slingshot', () => {
    for (const level of LEVELS) {
      for (const thing of level.things) {
        expect(thing.x).toBeGreaterThan(300);
        expect(thing.x).toBeLessThan(STAGE.width);
        // The ground stops at the edge, so a piece hanging past it would fall before the first shot.
        if (thing.kind !== 'bug') expect(thing.x + thing.width).toBeLessThanOrEqual(STAGE.width);
        expect(thing.y).toBeGreaterThan(0);
      }
    }
  });

  it('stands on its own: nothing breaks, falls or tips before the first shot', () => {
    for (const level of LEVELS) {
      const world = createLaunchWorld(level);
      const before = world.things();
      expect(stepFor(world, 180)).toEqual([]);
      for (const after of world.things()) {
        const was = before.find((thing) => thing.id === after.id);
        expect(after.gone).toBeNull();
        if (!was || after.kind === 'bug') continue;
        // Settling onto each other sinks a tower a little; nothing should slide or lean.
        expect(Math.abs(after.x - was.x)).toBeLessThan(2);
        expect(Math.abs(after.y - was.y)).toBeLessThan(5);
        expect(Math.abs(after.angle)).toBeLessThan(0.02);
      }
      expect(world.quiet()).toBe(true);
    }
  });
});

describe('Doug Launch physics', () => {
  it('knocks out a bug that falls from high up, and leaves one on the ground be', () => {
    const world = createLaunchWorld({
      shots: 1,
      things: [
        { kind: 'bug', x: 400, y: 40 },
        { kind: 'bug', x: 600, y: STAGE.ground - 12 },
      ],
    });
    expect(stepFor(world, 120)).toEqual(['bug']);
    // The one that fell has burst and gone; the one on the ground is still there.
    expect(world.things().map((thing) => [thing.id, thing.gone])).toEqual([[1, null]]);
  });

  it('breaks wood with a hit that stone takes, and wears the stone down a little', () => {
    const hit = (kind: 'wood' | 'stone') => {
      const world = createLaunchWorld(post(kind));
      stepFor(world, PHYSICS.settleSteps + 1);
      world.launch({ x: 340, y: STAGE.ground - 40 }, { x: 330, y: 0 });
      return { knocked: stepFor(world, 60), after: world.things()[0] };
    };
    expect(hit('wood').knocked).toEqual(['wood']);
    const stone = hit('stone');
    expect(stone.knocked).toEqual([]);
    expect(stone.after?.wear).toBeGreaterThan(0);
  });

  it('counts a bug that leaves the stage as out, and shows what broke for a moment before it goes', () => {
    const edge = { kind: 'bug', x: STAGE.width - 20, y: STAGE.ground - 12 } as const;
    const world = createLaunchWorld({ shots: 1, things: [edge] });
    stepFor(world, PHYSICS.settleSteps + 1);
    world.launch({ x: STAGE.width - 60, y: STAGE.ground - 12 }, { x: 200, y: 0 });
    expect(stepFor(world, 240)).toEqual(['bug']);
    expect(world.things()).toEqual([]);
  });

  it('stops the ground at the right edge, so what goes past falls off and is given back as it went', () => {
    const world = createLaunchWorld({ shots: 1, things: [] });
    world.launch({ x: STAGE.width - 40, y: STAGE.ground - PHYSICS.doug.radius }, { x: 300, y: 0 });
    let lowest = 0;
    for (let step = 0; step < 60; step += 1) {
      world.step();
      lowest = Math.max(lowest, world.doug()?.y ?? 0);
    }
    // Rolling along the ground he'd stay on it; past the edge he drops below it.
    expect(lowest).toBeGreaterThan(STAGE.ground);

    const edge = { kind: 'bug', x: STAGE.width - 20, y: STAGE.ground - 12 } as const;
    const pushed = createLaunchWorld({ shots: 1, things: [edge] });
    stepFor(pushed, PHYSICS.settleSteps + 1);
    pushed.launch({ x: STAGE.width - 60, y: STAGE.ground - 12 }, { x: 200, y: 0 });
    const left = [];
    for (let step = 0; step < 240; step += 1) left.push(...pushed.step().left);
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ kind: 'bug', gone: null });
    expect(left[0]?.vy).toBeGreaterThan(0);
  });

  it("caps how fast Doug spins, so a ball rolling flat out doesn't blur", () => {
    const world = createLaunchWorld({ shots: 1, things: [] });
    // Fired along the ground, friction would roll him far faster than the cap.
    world.launch({ x: 100, y: STAGE.ground - PHYSICS.doug.radius }, { x: 600, y: 0 });
    stepFor(world, 5);
    let last = world.doug()?.angle ?? 0;
    for (let step = 0; step < 30; step += 1) {
      world.step();
      const angle = world.doug()?.angle ?? 0;
      expect(Math.abs(angle - last)).toBeLessThanOrEqual(PHYSICS.doug.maxSpin / 60 + 0.01);
      last = angle;
    }
    expect(Math.abs(last)).toBeGreaterThan(1);
    // The cap is what held him back: rolling free at his speed he'd turn faster than it.
    const rolling = (world.doug()?.vx ?? 0) / PHYSICS.doug.radius;
    expect(rolling).toBeGreaterThan(PHYSICS.doug.maxSpin);
  });

  it('only counts as quiet once Doug and everything he hit have stopped', () => {
    const world = createLaunchWorld(post('wood'));
    stepFor(world, PHYSICS.settleSteps + 1);
    expect(world.quiet()).toBe(true);
    world.launch({ x: 200, y: 100 }, { x: 300, y: -200 });
    world.step();
    expect(world.quiet()).toBe(false);
    expect(world.doug()?.vx).toBeCloseTo(300, 0);
    world.dropDoug();
    expect(world.doug()).toBeNull();
  });
});
