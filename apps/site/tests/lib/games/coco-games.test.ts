import { describe, expect, it } from 'vitest';
import { COCO_FLAP, FLAP, type FlapState, stackBoxes } from '../../../src/lib/games/coco-flap';
import { COCO_HOP, cocoBox, HOP, type HopState } from '../../../src/lib/games/coco-hop';
import type { Game } from '../../../src/lib/games/game';

/** `state` after `steps` steps with no commands. */
function run<S, C>(game: Game<S, C>, state: S, steps: number): S {
  let now = state;
  for (let i = 0; i < steps; i += 1) now = game.step(now, []);
  return now;
}

describe('Coco Hop', () => {
  it('hops from the ground and lands again', () => {
    const hopped = COCO_HOP.step(COCO_HOP.start(1), ['hop']);
    expect(hopped.lift).toBeGreaterThan(0);
    expect(run(COCO_HOP, hopped, 60).lift).toBe(0);
  });

  it("doesn't hop again in the air", () => {
    const up = run(COCO_HOP, COCO_HOP.step(COCO_HOP.start(1), ['hop']), 5);
    expect(COCO_HOP.step(up, ['hop']).rise).toBeLessThan(up.rise);
  });

  it('keeps a hop pressed just before landing, and hops the moment she lands', () => {
    const falling: HopState = { ...COCO_HOP.start(1), lift: 4, rise: -300, nextIn: 9999 };
    const pressed = COCO_HOP.step(falling, ['hop']);
    expect(pressed.buffered).toBe(HOP.bufferMs);
    const landed = run(COCO_HOP, pressed, 3);
    expect(landed.lift).toBeGreaterThan(0);
    expect(landed.buffered).toBe(0);
  });

  it('lets a hop pressed too early run out', () => {
    const high: HopState = { ...COCO_HOP.step(COCO_HOP.start(1), ['hop']), nextIn: 9999 };
    const pressed = COCO_HOP.step(high, ['hop']);
    const down = run(COCO_HOP, pressed, 60);
    expect(down.lift).toBe(0);
    expect(down.buffered).toBe(0);
  });

  it('counts the time since landing, for the dust', () => {
    const falling: HopState = { ...COCO_HOP.start(1), lift: 2, rise: -300, nextIn: 9999 };
    expect(COCO_HOP.step(falling, []).sinceLanding).toBe(0);
    expect(COCO_HOP.start(1).sinceLanding).toBe(Number.POSITIVE_INFINITY);
  });

  it('runs further and faster as it goes, scoring the distance', () => {
    const later = run(COCO_HOP, COCO_HOP.start(1), 120);
    expect(later.speed).toBeGreaterThan(HOP.startSpeed);
    expect(COCO_HOP.score(later)).toBe(Math.floor(later.distance / HOP.perPoint));
    expect(later.obstacles.length).toBeGreaterThan(0);
  });

  it('ends when Coco runs into something, and stays over', () => {
    const braces = { kind: 'braces', x: HOP.coco.x + 10, float: 0 } as const;
    const blocked: HopState = { ...COCO_HOP.start(1), obstacles: [braces] };
    const hit = COCO_HOP.step(blocked, []);
    expect(COCO_HOP.isOver(hit)).toBe(true);
    expect(COCO_HOP.step(hit, ['hop'])).toBe(hit);
  });

  it('clears an obstacle hopped over in time', () => {
    const semicolon = { kind: 'semicolon', x: HOP.coco.x + 90, float: 0 } as const;
    let state: HopState = { ...COCO_HOP.start(1), obstacles: [semicolon], nextIn: 9999 };
    state = COCO_HOP.step(state, ['hop']);
    state = run(COCO_HOP, state, 50);
    expect(state.over).toBe(false);
  });

  it('crouches low while duck is held, and stands again when let go', () => {
    const ducked = COCO_HOP.step({ ...COCO_HOP.start(1), nextIn: 9999 }, ['duck']);
    expect(ducked.ducking).toBe(true);
    expect(cocoBox(ducked).height).toBe(HOP.duck.height);
    // Still held with nothing new pressed, so still low.
    expect(cocoBox(run(COCO_HOP, ducked, 10)).height).toBe(HOP.duck.height);
    const stood = COCO_HOP.step(ducked, ['stand']);
    expect(cocoBox(stood).height).toBe(HOP.coco.height);
  });

  it("can't hop from a crouch", () => {
    const ducked = COCO_HOP.step({ ...COCO_HOP.start(1), nextIn: 9999 }, ['duck']);
    expect(COCO_HOP.step(ducked, ['hop']).lift).toBe(0);
  });

  it('drops straight back down when ducking in the air', () => {
    const up = run(COCO_HOP, COCO_HOP.step({ ...COCO_HOP.start(1), nextIn: 9999 }, ['hop']), 5);
    const dropping = COCO_HOP.step(up, ['duck']);
    expect(dropping.rise).toBeLessThanOrEqual(-HOP.dropSpeed);
    const floating = run(COCO_HOP, up, 8);
    const dropped = run(COCO_HOP, dropping, 7);
    expect(dropped.lift).toBeLessThan(floating.lift);
    expect(run(COCO_HOP, dropping, 20).lift).toBe(0);
  });

  it('runs into a low comment standing up, and under it ducking', () => {
    const comment = { kind: 'comment', x: HOP.coco.x + 10, float: 18 } as const;
    const near: HopState = { ...COCO_HOP.start(1), obstacles: [comment], nextIn: 9999 };
    expect(COCO_HOP.step(near, []).over).toBe(true);
    expect(COCO_HOP.step(near, ['duck']).over).toBe(false);
  });

  it('runs under a high comment, but hops into it', () => {
    const comment = { kind: 'comment', x: HOP.coco.x + 10, float: 46 } as const;
    const near: HopState = { ...COCO_HOP.start(1), obstacles: [comment], nextIn: 9999 };
    expect(COCO_HOP.step(near, []).over).toBe(false);
    expect(COCO_HOP.step({ ...near, lift: 30, rise: 400 }, []).over).toBe(true);
  });

  it('only sends comments once she has run far enough', () => {
    const kindsSeen = (from: number) => {
      let state: HopState = { ...COCO_HOP.start(3), distance: from };
      const kinds = new Set<string>();
      for (let step = 0; step < 3000; step += 1) {
        const next = COCO_HOP.step(state, []);
        for (const obstacle of next.obstacles) kinds.add(obstacle.kind);
        // Kept from ever hitting anything, to see what comes, and stopped short of where comments start.
        const ahead = next.obstacles.filter((obstacle) => obstacle.x > HOP.width / 2);
        state = { ...next, over: false, obstacles: ahead };
        if (from === 0 && state.distance >= HOP.commentsFrom - HOP.width) break;
      }
      return kinds;
    };
    expect(kindsSeen(0).has('comment')).toBe(false);
    expect(kindsSeen(HOP.commentsFrom).has('comment')).toBe(true);
  });

  it('starts faster and speeds up to a higher top speed', () => {
    expect(COCO_HOP.start(1).speed).toBe(HOP.startSpeed);
    const long = run(COCO_HOP, { ...COCO_HOP.start(1), nextIn: Number.POSITIVE_INFINITY }, 60 * 60);
    expect(long.speed).toBe(HOP.topSpeed);
  });
});

describe('Coco Flap', () => {
  it('hovers until the first flap', () => {
    const start = COCO_FLAP.start(1);
    expect(run(COCO_FLAP, start, 30)).toBe(start);
  });

  it('lifts on a flap, then sinks', () => {
    const start = COCO_FLAP.start(1);
    const flapped = COCO_FLAP.step(start, ['flap']);
    expect(flapped.y).toBeLessThan(start.y);
    expect(run(COCO_FLAP, flapped, 40).y).toBeGreaterThan(flapped.y);
  });

  it('ends on the floor', () => {
    const sinking = run(COCO_FLAP, COCO_FLAP.step(COCO_FLAP.start(1), ['flap']), 200);
    expect(COCO_FLAP.isOver(sinking)).toBe(true);
  });

  it('keeps every gap reachable, and scores one for each gap passed', () => {
    let state: FlapState = COCO_FLAP.step(COCO_FLAP.start(7), ['flap']);
    for (const each of state.stacks) {
      const [top, bottom] = stackBoxes(each);
      expect(top.height).toBeGreaterThanOrEqual(FLAP.margin);
      expect(bottom.height).toBeGreaterThanOrEqual(FLAP.margin);
    }
    // Lined up in a gap that has just gone past her.
    state = { ...state, y: 140, stacks: [{ x: FLAP.coco.x - FLAP.stackWidth + 1, gapTop: 120, passed: false }] };
    const passed = COCO_FLAP.step(state, ['flap']);
    expect(COCO_FLAP.score(passed)).toBe(1);
  });

  it('counts how far the stacks have come, once she is flying', () => {
    const flying = run(COCO_FLAP, COCO_FLAP.step(COCO_FLAP.start(1), ['flap']), 10);
    expect(flying.distance).toBeCloseTo(FLAP.speed * (11 / 60));
  });

  it('ends on a stack', () => {
    const state: FlapState = {
      ...COCO_FLAP.step(COCO_FLAP.start(1), ['flap']),
      y: 10,
      stacks: [{ x: FLAP.coco.x, gapTop: 200, passed: false }],
    };
    expect(COCO_FLAP.step(state, []).over).toBe(true);
  });
});
