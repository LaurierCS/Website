/**
 * Doug Launch's physics: a planck.js (Box2D) world holding a level's posts, planks, stones and bugs, and Doug once
 * he's fired. Pieces tip, slide and fall onto each other; every hit wears down what it lands on, so a hard one
 * breaks wood (stone takes far more) and knocks a bug out. The ground stops at the stage's right edge, so what's
 * pushed past it tips off; a bug that leaves the stage is out too.
 *
 * The world is the one mutable thing in the arcade's rules: each step moves it on, and the rules copy out what
 * it looks like (`Snapshot`) for drawing and testing. It steps at a fixed rate, so a run is the same every time.
 */
import { type Body, BoxShape, CircleShape, type Contact, type ContactImpulse, EdgeShape, World } from 'planck';
import { type Point, STEP_MS } from './game';
import { type Level, type Material, PIECE, STAGE, type ThingKind } from './doug-levels';

/** World units in one of planck's metres; it's tuned for things from about 0.1 to 10 metres. */
const SCALE = 30;

export const PHYSICS = {
  /** Gravity in world units a second, every second. */
  gravity: 760,
  /** Doug is a ball; `maxSpin` (radians a second) keeps a hard hit from sending him round in a blur. */
  doug: { radius: 15, density: 4, friction: 0.6, bounce: 0.3, spinDrag: 4, maxSpin: 10 },
  materials: {
    wood: { density: 1, friction: 0.6, health: 12 },
    stone: { density: 3, friction: 0.7, health: 60 },
    bug: { density: 0.7, friction: 0.5, health: 2.5 },
  },
  /** How much of each impact a piece shrugs off, so a nudge or a short drop leaves no mark. */
  shrug: 0.6,
  /** Steps after a level is built before hits count, while the pieces settle onto each other. */
  settleSteps: 30,
  /** Steps a broken piece or knocked-out bug stays as a puff, for drawing. */
  puffSteps: 24,
  /** Slower than this (world units a second), something counts as still. */
  still: 12,
} as const;

/**
 * One post, plank, stone or bug as it is now: its middle, its turn (clockwise, in radians), how it's moving (world
 * units and radians a second) and its size.
 */
export type ThingView = Readonly<{
  id: number;
  kind: ThingKind;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  spin: number;
  width: number;
  height: number;
  /** How worn it is, from 0 (whole) to 1 (about to break). */
  wear: number;
  /** Steps since it broke or was knocked out, or null while it's still there. */
  gone: number | null;
}>;

export type DougView = Readonly<{ x: number; y: number; vx: number; vy: number; angle: number }>;

/** What happened in one step: what broke or was knocked out, and what left the stage, as it was going. */
export type StepResult = Readonly<{ knocked: readonly ThingKind[]; left: readonly ThingView[] }>;

export type LaunchWorld = Readonly<{
  /** Moves the world on one step. */
  step: () => StepResult;
  /** Fires Doug from `at` (world units) at `velocity` (world units a second). */
  launch: (at: Point, velocity: Point) => void;
  /** Takes Doug out of the world, at the end of his turn. */
  dropDoug: () => void;
  things: () => readonly ThingView[];
  /** Doug while he's in the world, or null. */
  doug: () => DougView | null;
  /** Whether Doug is still (or gone) and every piece and bug has stopped moving. */
  quiet: () => boolean;
}>;

type Live = {
  id: number;
  kind: ThingKind;
  width: number;
  height: number;
  body: Body | null;
  health: number;
  last: ThingView;
};

const toMetres = (point: Point) => ({ x: point.x / SCALE, y: (STAGE.ground - point.y) / SCALE });
const fromMetres = (point: Point) => ({ x: point.x * SCALE, y: STAGE.ground - point.y * SCALE });
const speedOf = (body: Body) => {
  const velocity = body.getLinearVelocity();
  return Math.hypot(velocity.x, velocity.y) * SCALE;
};
/** Whether something's middle is far enough past the stage's sides or bottom that it has gone. */
export const offStage = ({ x, y }: Point) => x < -40 || x > STAGE.width + 40 || y > STAGE.height + 40;
const totalOf = (impulse: ContactImpulse) => impulse.normalImpulses.reduce((sum, each) => sum + each, 0);

function viewOf(thing: Live, body: Body): ThingView {
  const at = fromMetres(body.getPosition());
  const velocity = body.getLinearVelocity();
  const full = PHYSICS.materials[thing.kind].health;
  return {
    id: thing.id,
    kind: thing.kind,
    x: at.x,
    y: at.y,
    angle: -body.getAngle(),
    vx: velocity.x * SCALE,
    vy: -velocity.y * SCALE,
    spin: -body.getAngularVelocity(),
    width: thing.width,
    height: thing.height,
    wear: 1 - thing.health / full,
    gone: null,
  };
}

function addPiece(world: World, kind: Material, middle: Point, width: number, height: number): Body {
  const body = world.createBody({ type: 'dynamic', position: toMetres(middle) });
  const material = PHYSICS.materials[kind];
  body.createFixture(new BoxShape(width / 2 / SCALE, height / 2 / SCALE), {
    density: material.density,
    friction: material.friction,
  });
  return body;
}

function addBug(world: World, middle: Point): Body {
  // Bugs roll a little, then stop, rather than rolling on for ever.
  const body = world.createBody({ type: 'dynamic', position: toMetres(middle), angularDamping: 3 });
  const material = PHYSICS.materials.bug;
  body.createFixture(new CircleShape(PIECE.bugRadius / SCALE), {
    density: material.density,
    friction: material.friction,
    restitution: 0.1,
  });
  return body;
}

export function createLaunchWorld(level: Level): LaunchWorld {
  const world = new World({ gravity: { x: 0, y: -PHYSICS.gravity / SCALE } });
  const floor = world.createBody({ type: 'static' });
  floor.createFixture(new EdgeShape({ x: -400 / SCALE, y: 0 }, { x: STAGE.width / SCALE, y: 0 }), {
    friction: 0.8,
  });

  const things = new Map<Body, Live>();
  const all: Live[] = [];
  for (const [id, thing] of level.things.entries()) {
    const width = thing.kind === 'bug' ? PIECE.bugRadius * 2 : thing.width;
    const height = thing.kind === 'bug' ? PIECE.bugRadius * 2 : thing.height;
    const middle = thing.kind === 'bug' ? thing : { x: thing.x + width / 2, y: thing.y + height / 2 };
    const body = thing.kind === 'bug' ? addBug(world, middle) : addPiece(world, thing.kind, middle, width, height);
    const health = PHYSICS.materials[thing.kind].health;
    const last: ThingView = {
      id,
      kind: thing.kind,
      x: middle.x,
      y: middle.y,
      angle: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      width,
      height,
      wear: 0,
      gone: null,
    };
    const live: Live = { id, kind: thing.kind, width, height, body, health, last };
    things.set(body, live);
    all.push(live);
  }

  let doug: Body | null = null;
  let steps = 0;
  // How hard each body was hit in the step being taken; planck reports it contact by contact as it solves them.
  // Only contacts that began this step count: they're the impacts, where one that carries on is something
  // resting on something else, which mustn't wear a tower down under its own weight.
  const hits = new Map<Body, number>();
  const impacts = new Set<Contact>();
  world.on('begin-contact', (contact: Contact) => {
    impacts.add(contact);
  });
  world.on('post-solve', (contact: Contact, impulse: ContactImpulse) => {
    if (!impacts.has(contact)) return;
    const total = totalOf(impulse);
    for (const body of [contact.getFixtureA().getBody(), contact.getFixtureB().getBody()]) {
      if (things.has(body)) hits.set(body, (hits.get(body) ?? 0) + total);
    }
  });

  function remove(thing: Live) {
    if (!thing.body) return;
    world.destroyBody(thing.body);
    things.delete(thing.body);
    thing.body = null;
    thing.last = { ...thing.last, gone: 0 };
  }

  function step(): StepResult {
    hits.clear();
    impacts.clear();
    world.step(STEP_MS / 1000, 8, 3);
    steps += 1;
    if (doug) {
      const spin = doug.getAngularVelocity();
      const { maxSpin } = PHYSICS.doug;
      if (Math.abs(spin) > maxSpin) doug.setAngularVelocity(Math.sign(spin) * maxSpin);
    }
    const knocked: ThingKind[] = [];
    const left: ThingView[] = [];
    for (const thing of all) {
      const { body } = thing;
      if (!body) {
        if (thing.last.gone !== null) thing.last = { ...thing.last, gone: thing.last.gone + 1 };
        continue;
      }
      const hit = (hits.get(body) ?? 0) - PHYSICS.shrug;
      if (steps > PHYSICS.settleSteps && hit > 0) thing.health -= hit;
      thing.last = viewOf(thing, body);
      if (thing.health <= 0) {
        knocked.push(thing.kind);
        remove(thing);
      } else if (offStage(thing.last)) {
        // A bug that leaves the stage is out; a piece that does just goes, with no puff.
        if (thing.kind === 'bug') knocked.push('bug');
        left.push(thing.last);
        remove(thing);
        thing.last = { ...thing.last, gone: PHYSICS.puffSteps };
      }
    }
    return { knocked, left };
  }

  function launch(at: Point, velocity: Point) {
    if (doug) world.destroyBody(doug);
    const { radius, density, friction, bounce, spinDrag } = PHYSICS.doug;
    doug = world.createBody({
      type: 'dynamic',
      position: toMetres(at),
      linearVelocity: { x: velocity.x / SCALE, y: -velocity.y / SCALE },
      angularDamping: spinDrag,
      bullet: true,
    });
    doug.createFixture(new CircleShape(radius / SCALE), { density, friction, restitution: bounce });
  }

  function dropDoug() {
    if (doug) world.destroyBody(doug);
    doug = null;
  }

  function dougView(): DougView | null {
    if (!doug) return null;
    const at = fromMetres(doug.getPosition());
    const velocity = doug.getLinearVelocity();
    return { x: at.x, y: at.y, vx: velocity.x * SCALE, vy: -velocity.y * SCALE, angle: -doug.getAngle() };
  }

  function quiet(): boolean {
    const dougStill = !doug || speedOf(doug) < PHYSICS.still || offStage(fromMetres(doug.getPosition()));
    return dougStill && [...things.keys()].every((body) => !body.isAwake() || speedOf(body) < PHYSICS.still);
  }

  return {
    step,
    launch,
    dropDoug,
    things: () =>
      all.map((thing) => thing.last).filter((view) => view.gone === null || view.gone < PHYSICS.puffSteps),
    doug: dougView,
    quiet,
  };
}
