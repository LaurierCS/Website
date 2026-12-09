/**
 * Doug Launch on the screen: hills behind, grass along the ground, a wooden slingshot, towers of wooden boards,
 * crates and stone, each turned as it falls and cracking as it wears, round bugs that burst into bits when
 * they're out, and while Doug is pulled back, the band round him and a dotted line of where he'll go. He faces
 * the towers and rolls like the ball he is once he lands. Drag him back and let go; on a keyboard the arrows pull
 * him back and space or Enter lets go.
 *
 * It spills past its window: Doug and the pieces carry on over the page round it, and where one breaks through
 * the window's edge, out or back in, shards fly and a ring spreads, and Doug pops as he goes through.
 */
import { ARCADE } from '../../content/arcade';
import {
  type Burst,
  DOUG_LAUNCH,
  dougBox,
  type Escapee,
  LAUNCH,
  type LaunchCommand,
  type LaunchState,
} from '../../lib/games/doug-launch';
import { LEVELS } from '../../lib/games/doug-levels';
import { PHYSICS, type ThingView } from '../../lib/games/doug-world';
import type { Point } from '../../lib/games/game';
import {
  type Cartridge,
  type GameArt,
  type GameColors,
  makeSession,
  type Paint,
  type PointerPhase,
} from '../../lib/games/session';
import { drawMascotPart, fillWorld, roundBox, shadow } from './draw';

const { anchor, ground } = LAUNCH;
const NUDGE = 6;
// Where Doug himself is in his picture, as shares of it: the picture has room round him, and the ball spins about
// his middle, not the picture's.
const DOUG_BODY = { x: 162 / 510, y: 17 / 459, width: 322 / 510, height: 308 / 459 } as const;
// A little wider than the ball, so his round body fills it.
const DOUG_DRAWN = LAUNCH.doug + 4;
// How long Doug's pop through the window's edge lasts, in steps, and how much bigger he gets at its height.
const POP = { steps: 12, grow: 0.35 } as const;
// The shards a burst throws: how many, how wide they fan out (radians) and how fast they go.
const SHARDS = { count: 10, fan: 2, speed: 110, extra: 110, size: 8 } as const;
// Where the band is tied, on the tips of the slingshot's two arms.
const BACK_TIP = { x: anchor.x - 12, y: anchor.y - 4 };
const FRONT_TIP = { x: anchor.x + 12, y: anchor.y - 2 };

function hills(context: CanvasRenderingContext2D, colors: GameColors) {
  context.save();
  context.globalAlpha = 0.5;
  context.fillStyle = colors.raised;
  for (const [x, radius] of [[150, 170], [430, 120], [660, 190]] as const) {
    context.beginPath();
    context.ellipse(x, ground + 20, radius, radius * 0.55, 0, Math.PI, 0);
    context.fill();
  }
  context.restore();
}

function groundLine(context: CanvasRenderingContext2D, colors: GameColors) {
  context.fillStyle = colors.chip;
  context.fillRect(0, ground, LAUNCH.width, LAUNCH.height - ground);
  context.fillStyle = colors.live;
  context.globalAlpha = 0.6;
  context.fillRect(0, ground, LAUNCH.width, 3);
  context.strokeStyle = colors.live;
  context.lineWidth = 2;
  context.lineCap = 'round';
  context.beginPath();
  for (let x = 14; x < LAUNCH.width; x += 47) {
    context.moveTo(x, ground);
    context.lineTo(x - 3, ground - 6);
    context.moveTo(x + 4, ground);
    context.lineTo(x + 6, ground - 5);
  }
  context.stroke();
  context.globalAlpha = 1;
}

/** The slingshot's wood: a post with two arms, a darker edge and a lighter one. */
function slingshot(context: CanvasRenderingContext2D, colors: GameColors) {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const [color, width] of [[colors.orangeInk, 9], [colors.orange, 5]] as const) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(anchor.x, ground);
    context.lineTo(anchor.x, anchor.y + 26);
    context.lineTo(BACK_TIP.x, BACK_TIP.y);
    context.moveTo(anchor.x, anchor.y + 26);
    context.lineTo(FRONT_TIP.x, FRONT_TIP.y);
    context.stroke();
  }
}

function band(context: CanvasRenderingContext2D, from: Point, to: Point, colors: GameColors) {
  context.strokeStyle = colors.pink;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.stroke();
}

/** Cracks on a piece that's taken hits: one once it's a third worn, two past two thirds. */
function cracks(context: CanvasRenderingContext2D, width: number, height: number, wear: number, color: string) {
  if (wear < 0.33) return;
  context.strokeStyle = color;
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(-width * 0.1, -height / 2);
  context.lineTo(width * 0.05, -height * 0.1);
  context.lineTo(-width * 0.08, height * 0.2);
  if (wear >= 0.66) {
    context.moveTo(width / 2, height * 0.1);
    context.lineTo(width * 0.2, 0);
    context.lineTo(width * 0.28, -height * 0.3);
  }
  context.stroke();
}

/** Wood: a crate keeps its frame and brace; a post or plank is a board with grain along it. */
function wood(context: CanvasRenderingContext2D, width: number, height: number, colors: GameColors) {
  roundBox(context, { x: -width / 2, y: -height / 2, width, height }, 2, colors.orange);
  context.strokeStyle = colors.orangeInk;
  context.lineWidth = 2;
  context.strokeRect(-width / 2 + 1, -height / 2 + 1, width - 2, height - 2);
  context.beginPath();
  if (Math.min(width, height) > 24) {
    context.moveTo(-width / 2 + 4, height / 2 - 4);
    context.lineTo(width / 2 - 4, -height / 2 + 4);
    context.moveTo(-width / 2 + 2, 0);
    context.lineTo(width / 2 - 2, 0);
  } else if (width >= height) {
    for (let seam = -width / 2 + 30; seam < width / 2 - 10; seam += 30) {
      context.moveTo(seam, -height / 2 + 2);
      context.lineTo(seam + 6, -height / 2 + 2);
    }
  } else {
    for (let seam = -height / 2 + 24; seam < height / 2 - 8; seam += 24) {
      context.moveTo(-width / 2 + 2, seam);
      context.lineTo(-width / 2 + 2, seam + 6);
    }
  }
  context.stroke();
}

/** Stone: grey with a darker edge and a few flecks, at fixed spots so they don't flicker. */
function stone(context: CanvasRenderingContext2D, width: number, height: number, colors: GameColors) {
  roundBox(context, { x: -width / 2, y: -height / 2, width, height }, 3, colors.muted);
  context.strokeStyle = colors.line;
  context.lineWidth = 2;
  context.strokeRect(-width / 2 + 1, -height / 2 + 1, width - 2, height - 2);
  context.fillStyle = colors.line;
  for (const [across, down] of [[0.2, 0.3], [0.65, 0.6], [0.45, 0.2], [0.8, 0.35], [0.3, 0.75]] as const) {
    context.fillRect(-width / 2 + across * width - 1, -height / 2 + down * height - 1, 2, 2);
  }
}

/** A bug: a round pink shell with a line down it, a pale face with two eyes, and three legs each side. */
function bug(context: CanvasRenderingContext2D, size: number, colors: GameColors) {
  const radius = size / 2;
  context.strokeStyle = colors.ink;
  context.lineWidth = 2;
  context.beginPath();
  for (const leg of [-6, 0, 6]) {
    context.moveTo(leg, radius - 5);
    context.lineTo(leg - 3, radius + 1);
    context.moveTo(leg, radius - 5);
    context.lineTo(leg + 3, radius + 1);
  }
  context.stroke();
  context.fillStyle = colors.pink;
  context.beginPath();
  context.arc(0, 0, radius - 2, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = colors.pinkInk;
  context.fillRect(-1, -radius + 3, 2, size - 6);
  context.fillStyle = colors.paper;
  context.beginPath();
  context.arc(-radius + 4, -2, 6, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = colors.ink;
  for (const eye of [-radius + 1, -radius + 5]) context.fillRect(eye, -4, 2, 3);
}

/** Bits of what broke, flying out from where it was and fading. */
function puff(context: CanvasRenderingContext2D, thing: ThingView, gone: number, colors: GameColors) {
  const done = gone / PHYSICS.puffSteps;
  const color = thing.kind === 'bug' ? colors.pink : thing.kind === 'stone' ? colors.muted : colors.orange;
  context.globalAlpha = 1 - done;
  context.fillStyle = color;
  const reach = 6 + done * 22;
  for (let bit = 0; bit < 7; bit += 1) {
    const toward = (bit / 7) * Math.PI * 2 + thing.id;
    context.fillRect(Math.cos(toward) * reach - 2, Math.sin(toward) * reach - 2 + done * 8, 4, 4);
  }
  context.globalAlpha = 1;
}

type Piece = Pick<ThingView, 'kind' | 'x' | 'y' | 'angle' | 'width' | 'height' | 'wear'>;

/** A piece or a bug, turned with it; a bug stays upright as it rolls, so it's always a bug. */
function piece(context: CanvasRenderingContext2D, view: Piece, colors: GameColors) {
  context.save();
  context.translate(view.x, view.y);
  if (view.kind === 'bug') bug(context, view.width, colors);
  else {
    context.rotate(view.angle);
    if (view.kind === 'stone') stone(context, view.width, view.height, colors);
    else wood(context, view.width, view.height, colors);
    cracks(context, view.width, view.height, view.wear, view.kind === 'stone' ? colors.line : colors.orangeInk);
  }
  context.restore();
}

/** A piece or a bug where it is now, or its puff once it's broken. */
function thing(context: CanvasRenderingContext2D, view: ThingView, colors: GameColors) {
  if (view.gone === null) {
    piece(context, view, colors);
    return;
  }
  context.save();
  context.translate(view.x, view.y);
  puff(context, view, view.gone, colors);
  context.restore();
}

/** Doug with his middle at `middle`, turned `turn`, a little bigger for a moment as he pops through an edge. */
function dougAt(context: CanvasRenderingContext2D, art: GameArt, middle: Point, turn: number, pop = 1) {
  drawMascotPart(context, art.doug, DOUG_BODY, middle, DOUG_DRAWN * pop, turn, true);
}

/** How big Doug is drawn: just after he breaks through the window's edge, he swells and settles back. */
function popOf(bursts: readonly Burst[]): number {
  const latest = bursts.findLast((burst) => burst.doug && burst.age < POP.steps);
  return latest ? 1 + POP.grow * Math.sin((Math.PI * latest.age) / POP.steps) : 1;
}

/**
 * Where something broke through the window's edge: a ring spreading from the spot, and shards thrown on the way
 * it was going, falling and fading. Each shard's angle and speed come from its number and the burst's, so they
 * scatter differently each time without flickering from frame to frame.
 */
function burst(context: CanvasRenderingContext2D, { id, x, y, heading, doug, age }: Burst, colors: GameColors) {
  const done = age / LAUNCH.burstSteps;
  const seconds = age / 60;
  context.save();
  context.globalAlpha = 1 - done;
  context.strokeStyle = colors.sky;
  context.lineWidth = 3;
  context.beginPath();
  context.arc(x, y, (doug ? 10 : 6) + age * 1.6, 0, Math.PI * 2);
  context.stroke();
  const shades = [colors.paper, colors.sky, colors.yellow];
  for (let shard = 0; shard < SHARDS.count; shard += 1) {
    const wobble = ((id * 7 + shard * 13) % 5) / 4;
    const toward = heading + (shard / (SHARDS.count - 1) - 0.5) * SHARDS.fan + (wobble - 0.5) * 0.3;
    const speed = SHARDS.speed + wobble * SHARDS.extra;
    const size = SHARDS.size * (1 - done * 0.5);
    context.save();
    context.translate(
      x + Math.cos(toward) * speed * seconds,
      y + Math.sin(toward) * speed * seconds + 0.3 * LAUNCH.gravity * seconds * seconds,
    );
    context.rotate(toward + age * 0.3);
    context.fillStyle = shades[shard % shades.length] ?? colors.paper;
    context.beginPath();
    context.moveTo(size, 0);
    context.lineTo(-size / 2, size * 0.6);
    context.lineTo(-size / 2, -size * 0.6);
    context.closePath();
    context.fill();
    context.restore();
  }
  context.restore();
}

/** Something that fell out of the window, carrying on down the page. */
function escapee(context: CanvasRenderingContext2D, fallen: Escapee, art: GameArt, colors: GameColors) {
  if (fallen.kind === 'doug') dougAt(context, art, fallen, fallen.angle);
  else piece(context, { ...fallen, kind: fallen.kind }, colors);
}

/** Dots along the path Doug would fly if let go from `pull` now. */
function aimDots(context: CanvasRenderingContext2D, pull: Point, colors: GameColors) {
  const vx = (anchor.x - pull.x) * LAUNCH.power;
  let vy = (anchor.y - pull.y) * LAUNCH.power;
  let { x, y } = pull;
  context.fillStyle = colors.muted;
  for (let dot = 0; dot < 14; dot += 1) {
    for (let step = 0; step < 4; step += 1) {
      vy += LAUNCH.gravity / 60;
      x += vx / 60;
      y += vy / 60;
    }
    if (y > ground) break;
    context.beginPath();
    context.arc(x, y, 2.5 - dot * 0.1, 0, Math.PI * 2);
    context.fill();
  }
}

/** What carries on past the window, on the page round it: the pieces, Doug, what fell out and the bursts. */
function drawOutside(state: LaunchState, context: CanvasRenderingContext2D, art: GameArt, colors: GameColors) {
  for (const view of state.things) thing(context, view, colors);
  if (state.phase === 'flying' && !state.dougOut) {
    dougAt(context, art, state.doug, state.doug.angle, popOf(state.bursts));
  }
  for (const fallen of state.escapees) escapee(context, fallen, art, colors);
  for (const each of state.bursts) burst(context, each, colors);
}

function draw(state: LaunchState, { context, art, colors, outside }: Paint) {
  fillWorld(context, LAUNCH.width, LAUNCH.height, colors.board);
  hills(context, colors);
  groundLine(context, colors);

  for (const view of state.things) thing(context, view, colors);

  const { pull } = state;
  const aiming = state.phase === 'aiming' && pull !== null;
  // The band's back strand goes behind Doug and the front one over him, so he sits in it.
  if (aiming) band(context, BACK_TIP, pull, colors);
  slingshot(context, colors);
  if (aiming) aimDots(context, pull, colors);

  if (!state.dougOut) {
    const doug = dougBox(state);
    shadow(context, doug.x + doug.width / 2, ground + 1, doug.width, colors.ink, 0.4);
    // He's a ball in the physics, so he turns as the ball does: straight in flight, rolling once he lands or hits
    // something. Tilting him by where he's heading instead shook him from frame to frame as he settled.
    const middle = { x: doug.x + doug.width / 2, y: doug.y + doug.height / 2 };
    dougAt(context, art, middle, state.phase === 'flying' ? state.doug.angle : 0, popOf(state.bursts));
  }
  if (aiming) band(context, pull, FRONT_TIP, colors);
  for (const each of state.bursts) burst(context, each, colors);
  if (outside) drawOutside(state, outside, art, colors);
}

function key(name: string): LaunchCommand | null {
  switch (name) {
    case 'ArrowLeft':
      return { kind: 'nudge', by: { x: -NUDGE, y: 0 } };
    case 'ArrowRight':
      return { kind: 'nudge', by: { x: NUDGE, y: 0 } };
    case 'ArrowUp':
      return { kind: 'nudge', by: { x: 0, y: -NUDGE } };
    case 'ArrowDown':
      return { kind: 'nudge', by: { x: 0, y: NUDGE } };
    case ' ':
    case 'Enter':
      return { kind: 'release' };
    default:
      return null;
  }
}

function pointer(phase: PointerPhase, at: Point): LaunchCommand {
  if (phase === 'down') return { kind: 'grab', at };
  return phase === 'up' ? { kind: 'release' } : { kind: 'aim', at };
}

const status = (state: LaunchState) =>
  `${ARCADE.screen.level} ${state.level + 1}/${LEVELS.length} · ${state.shotsLeft} ${ARCADE.screen.shots}`;

export const cartridge: Cartridge = {
  newRun: (seed) =>
    makeSession(DOUG_LAUNCH, { draw, key, pointer, status, won: (state) => state.won, spills: true }, seed),
};
