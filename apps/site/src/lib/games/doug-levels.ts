/**
 * Doug Launch's stage and its fifteen levels: where each wooden post, plank and crate, each stone and each bug
 * starts. They're part of the rules, not content: moving a plank changes how a level plays and whether it stands,
 * which the tests check. Levels are built from floors (two posts with a plank across) stacked into towers.
 */

/** The world in its own units: x to the right and y down, with the ground's top at `ground`. */
export const STAGE = { width: 720, height: 300, ground: 272 } as const;

export const PIECE = { post: 10, plank: 10, crate: 36, bugRadius: 12 } as const;

export type Material = 'wood' | 'stone';
export type ThingKind = Material | 'bug';

/** A post, plank, crate or stone, upright, by its top-left corner and size. */
export type LevelPiece = Readonly<{ kind: Material; x: number; y: number; width: number; height: number }>;
/** A bug, round, by its middle. */
export type LevelBug = Readonly<{ kind: 'bug'; x: number; y: number }>;
export type LevelThing = LevelPiece | LevelBug;

export type Level = Readonly<{ shots: number; things: readonly LevelThing[] }>;

const { ground } = STAGE;

const block = (x: number, bottom: number, kind: Material = 'wood', size: number = PIECE.crate): LevelPiece => ({
  kind,
  x,
  y: bottom - size,
  width: size,
  height: size,
});
const plank = (x: number, bottom: number, width: number, kind: Material = 'wood'): LevelPiece => ({
  kind,
  x,
  y: bottom - PIECE.plank,
  width,
  height: PIECE.plank,
});
const bug = (middle: number, bottom: number): LevelBug => ({
  kind: 'bug',
  x: middle,
  y: bottom - PIECE.bugRadius,
});

/** Crates one on another from the ground, and the top of the last. */
function column(x: number, count: number, kind: Material = 'wood', bottom: number = ground) {
  const things = Array.from({ length: count }, (_, index) => block(x, bottom - index * PIECE.crate, kind));
  return { things, top: bottom - count * PIECE.crate };
}

type TowerLook = Readonly<{ posts?: Material; planks?: Material; bottom?: number }>;

/**
 * Floors one on another: each two posts `heights[n]` tall at the edges of `width`, and a plank across them. Gives
 * the pieces, the bottom of each floor (where a bug inside it stands) and the top of the last plank.
 */
function tower(x: number, width: number, heights: readonly number[], look: TowerLook = {}) {
  const things: LevelPiece[] = [];
  const floors: number[] = [];
  let bottom = look.bottom ?? ground;
  for (const height of heights) {
    floors.push(bottom);
    const posts = look.posts ?? 'wood';
    things.push(
      { kind: posts, x, y: bottom - height, width: PIECE.post, height },
      { kind: posts, x: x + width - PIECE.post, y: bottom - height, width: PIECE.post, height },
      plank(x, bottom - height, width, look.planks ?? 'wood'),
    );
    bottom -= height + PIECE.plank;
  }
  return { things, floors, top: bottom, middle: x + width / 2 };
}

/** A floor's bottom by number, for a level that names one that isn't there (a mistake in the level). */
function floor(floors: readonly number[], index: number): number {
  const found = floors[index];
  if (found === undefined) throw new Error(`The tower has no floor ${index}.`);
  return found;
}

function level(shots: number, ...things: readonly (LevelThing | readonly LevelThing[])[]): Level {
  return { shots, things: things.flat() };
}

/** The levels in order, from one stack to a castle. */
export const LEVELS: readonly Level[] = [
  // A stack of crates with a bug on top.
  (() => {
    const stack = column(520, 3);
    return level(3, stack.things, bug(538, stack.top));
  })(),
  // One floor: a bug under the plank and one on it.
  (() => {
    const hut = tower(500, 90, [50]);
    return level(3, hut.things, bug(hut.middle, ground), bug(hut.middle, hut.top));
  })(),
  // A short stack in front of a two-floor tower.
  (() => {
    const stack = column(430, 2);
    const back = tower(580, 80, [50, 50]);
    return level(3, stack.things, bug(448, stack.top), back.things, bug(back.middle, back.top));
  })(),
  // Three floors up.
  (() => {
    const high = tower(520, 90, [50, 50, 50]);
    return level(3, high.things, bug(high.middle, ground), bug(high.middle, high.top));
  })(),
  // Stone floors that wood can't hold up for long.
  (() => {
    const roofed = tower(500, 100, [50, 50], { planks: 'stone' });
    return level(3, roofed.things, bug(roofed.middle, ground), bug(roofed.middle, floor(roofed.floors, 1)));
  })(),
  // A pyramid of crates.
  (() => {
    const bottomRow = [460, 496, 532].map((x) => block(x, ground));
    const middleRow = [478, 514].map((x) => block(x, ground - PIECE.crate));
    const topCrate = block(496, ground - PIECE.crate * 2);
    return level(3, bottomRow, middleRow, topCrate, bug(514, ground - PIECE.crate * 3), bug(620, ground));
  })(),
  // A bridge on two stacks, with a bug under it.
  (() => {
    const left = column(450, 2);
    const right = column(600, 2);
    return level(
      3,
      left.things,
      right.things,
      plank(450, left.top, 186),
      bug(500, left.top - PIECE.plank),
      bug(586, left.top - PIECE.plank),
      bug(543, ground),
    );
  })(),
  // Wood on a stone base.
  (() => {
    const base = [block(520, ground, 'stone'), block(556, ground, 'stone')];
    const top = tower(520, 72, [40, 40, 40], { bottom: ground - PIECE.crate });
    return level(3, base, top.things, bug(top.middle, floor(top.floors, 1)), bug(top.middle, top.top));
  })(),
  // Twin towers, four floors each.
  (() => {
    const near = tower(450, 70, [40, 40, 40, 40]);
    const far = tower(600, 70, [40, 40, 40, 40]);
    return level(
      3,
      near.things,
      far.things,
      bug(near.middle, near.top),
      bug(far.middle, far.top),
      bug(far.middle, floor(far.floors, 1)),
    );
  })(),
  // A stone wall in front of the tower.
  (() => {
    const wall = column(420, 3, 'stone');
    const keep = tower(540, 90, [50, 50, 50]);
    return level(
      4,
      wall.things,
      keep.things,
      bug(keep.middle, ground),
      bug(keep.middle, floor(keep.floors, 1)),
      bug(keep.middle, keep.top),
    );
  })(),
  // Stone floors three high, a bug on each.
  (() => {
    const roofed = tower(470, 90, [45, 45, 45], { planks: 'stone' });
    return level(
      4,
      roofed.things,
      bug(roofed.middle, ground),
      bug(roofed.middle, floor(roofed.floors, 1)),
      bug(roofed.middle, floor(roofed.floors, 2)),
      bug(roofed.middle, roofed.top),
    );
  })(),
  // A thin tower five floors high, behind a crate.
  (() => {
    const crate = column(430, 1);
    const high = tower(560, 70, [30, 30, 30, 30, 30]);
    return level(
      4,
      crate.things,
      bug(448, crate.top),
      high.things,
      bug(high.middle, floor(high.floors, 1)),
      bug(high.middle, floor(high.floors, 3)),
      bug(high.middle, high.top),
    );
  })(),
  // Three towers, short to tall to middling.
  (() => {
    const short = tower(420, 70, [40]);
    const tall = tower(520, 70, [40, 40, 40]);
    const middling = tower(620, 70, [40, 40]);
    return level(
      4,
      short.things,
      tall.things,
      middling.things,
      bug(short.middle, short.top),
      bug(tall.middle, tall.top),
      bug(middling.middle, middling.top),
      bug(tall.middle, ground),
    );
  })(),
  // A stone bunker with a wooden tower on its roof.
  (() => {
    const bunker = tower(500, 110, [40], { posts: 'stone', planks: 'stone' });
    const above = tower(510, 90, [45, 45], { bottom: bunker.top });
    return level(
      4,
      bunker.things,
      above.things,
      bug(bunker.middle, ground),
      bug(above.middle, bunker.top),
      bug(above.middle, floor(above.floors, 1)),
      bug(above.middle, above.top),
    );
  })(),
  // The castle: a stone wall, two towers and a bridge between them.
  (() => {
    const wall = column(420, 2, 'stone');
    const left = tower(480, 70, [40, 40, 40]);
    const right = tower(610, 70, [40, 40, 40]);
    return level(
      4,
      wall.things,
      left.things,
      right.things,
      plank(480, left.top, 200),
      bug(580, left.top - PIECE.plank),
      bug(left.middle, floor(left.floors, 1)),
      bug(right.middle, floor(right.floors, 1)),
      bug(580, ground),
      bug(right.middle, right.top - PIECE.plank),
    );
  })(),
];
