/**
 * Krill Crossing on the screen: grass with tufts, grey roads with kerbs and a dashed middle, bikes with riders and
 * the shuttle on them, and slush with ripples and ice floating on it. Krill hops a square at a time with a little
 * arc and a squash as he lands, and the view glides up after him. Hit on a road he flattens and topples over;
 * in the slush he sinks out of sight with rings spreading round him. The arrow keys hop; on a touch screen a
 * swipe hops that way and a tap hops up.
 */
import type { Box, Point } from '../../lib/games/game';
import {
  CROSSING,
  type CrossingCommand,
  type CrossingState,
  KRILL_CROSSING,
  type Lane,
  laneAt,
  laneThings,
} from '../../lib/games/krill-crossing';
import { type Cartridge, type GameColors, makeSession, type Paint, type PointerPhase } from '../../lib/games/session';
import { drawMascot, fillWorld, roundBox, shadow, wrap } from './draw';

const { cell, width, height } = CROSSING;
// How far a press has to move to count as a swipe rather than a tap.
const SWIPE = 18;
// How high Krill goes over a hop, and how long he squashes as he lands.
const HOP_HEIGHT = 10;
const SQUASH_MS = 80;

const rowTop = (row: number, view: number) => height - (row - view + 1) * cell;

/** The same small number for the same row and spot, so scenery stays put as the lanes scroll. */
const pick = (row: number, spot: number, of: number) => Math.abs((row * 73 + spot * 151) % of);

function grass(context: CanvasRenderingContext2D, row: number, y: number, colors: GameColors) {
  context.globalAlpha = 0.16;
  context.fillStyle = colors.live;
  context.fillRect(0, y, width, cell);
  // Tufts, two short blades each, scattered the same way every time the row comes on.
  context.globalAlpha = 0.45;
  context.strokeStyle = colors.live;
  context.lineWidth = 2;
  context.lineCap = 'round';
  context.beginPath();
  for (let tuft = 0; tuft < 9; tuft += 1) {
    const x = tuft * 82 + pick(row, tuft, 60);
    const base = y + 12 + pick(row, tuft + 9, 20);
    context.moveTo(x, base);
    context.lineTo(x - 3, base - 6);
    context.moveTo(x + 4, base);
    context.lineTo(x + 6, base - 7);
  }
  context.stroke();
  context.globalAlpha = 1;
}

function road(context: CanvasRenderingContext2D, y: number, colors: GameColors) {
  context.fillStyle = colors.chip;
  context.fillRect(0, y, width, cell);
  // Kerbs along both edges, so two roads side by side read as two.
  context.fillStyle = colors.line;
  context.fillRect(0, y, width, 2);
  context.fillRect(0, y + cell - 2, width, 2);
  context.globalAlpha = 0.55;
  context.fillStyle = colors.paper;
  for (let x = 8; x < width; x += 36) context.fillRect(x, y + cell / 2 - 1, 18, 2);
  context.globalAlpha = 1;
}

function slush(context: CanvasRenderingContext2D, of: Lane, y: number, ms: number, colors: GameColors) {
  context.globalAlpha = 0.35;
  context.fillStyle = colors.blue;
  context.fillRect(0, y, width, cell);
  // Ripples drifting with the current.
  context.globalAlpha = 0.4;
  context.strokeStyle = colors.sky;
  context.lineWidth = 1.5;
  context.beginPath();
  const drift = of.direction * of.speed * 0.4 * (ms / 1000);
  for (let ripple = 0; ripple < 12; ripple += 1) {
    const x = wrap(ripple * 64 + drift + (ripple % 2) * 20, width + 40) - 20;
    const rippleY = y + 10 + (ripple % 3) * 10;
    context.moveTo(x, rippleY);
    context.quadraticCurveTo(x + 5, rippleY - 3, x + 10, rippleY);
    context.quadraticCurveTo(x + 15, rippleY + 3, x + 20, rippleY);
  }
  context.stroke();
  context.globalAlpha = 1;
}

/** A floe of ice: pale, with a shine along the top and a blue edge where it sits in the water. */
function floe(context: CanvasRenderingContext2D, x: number, length: number, y: number, colors: GameColors) {
  roundBox(context, { x: x + 2, y: y + 8, width: length - 4, height: cell - 12 }, 8, colors.sky);
  roundBox(context, { x: x + 2, y: y + 5, width: length - 4, height: cell - 13 }, 8, colors.paper);
  context.globalAlpha = 0.8;
  roundBox(context, { x: x + 10, y: y + 9, width: length * 0.4, height: 3 }, 2, colors.sky);
  context.globalAlpha = 1;
}

/** A bike seen side on: two wheels, the frame, and a rider with their head out the way they're going. */
function bike(context: CanvasRenderingContext2D, x: number, y: number, facing: 1 | -1, colors: GameColors) {
  const middle = x + cell / 2;
  const wheelY = y + cell - 11;
  context.strokeStyle = colors.paper;
  context.lineWidth = 2;
  context.beginPath();
  context.arc(middle - 10, wheelY, 6, 0, Math.PI * 2);
  context.moveTo(middle + 16, wheelY);
  context.arc(middle + 10, wheelY, 6, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = colors.orange;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(middle - 10, wheelY);
  context.lineTo(middle, wheelY - 8);
  context.lineTo(middle + 10, wheelY);
  context.stroke();
  roundBox(context, { x: middle - 6, y: y + 6, width: 12, height: 14 }, 5, colors.orange);
  context.fillStyle = colors.yellow;
  context.beginPath();
  context.arc(middle + facing * 6, y + 7, 5, 0, Math.PI * 2);
  context.fill();
}

/** The campus shuttle: long and yellow, wheels under it, windows down the side, a windscreen and light in front. */
function shuttle(
  context: CanvasRenderingContext2D,
  x: number,
  length: number,
  y: number,
  facing: 1 | -1,
  colors: GameColors,
) {
  context.fillStyle = colors.ink;
  for (const wheel of [x + 15, x + length - 15]) {
    context.beginPath();
    context.arc(wheel, y + cell - 7, 5, 0, Math.PI * 2);
    context.fill();
  }
  roundBox(context, { x: x + 2, y: y + 5, width: length - 4, height: cell - 13 }, 7, colors.yellow);
  context.fillStyle = colors.yellowInk;
  context.fillRect(x + 4, y + cell - 13, length - 8, 3);
  const windscreen = { x: facing === 1 ? x + length - 16 : x + 4, y: y + 9, width: 12, height: 12 };
  roundBox(context, windscreen, 3, colors.blueInk);
  const firstWindow = facing === 1 ? x + 10 : x + 22;
  for (let window = firstWindow; window < firstWindow + length - 36; window += 14) {
    roundBox(context, { x: window, y: y + 9, width: 9, height: 8 }, 2, colors.board);
  }
  context.fillStyle = colors.paper;
  context.beginPath();
  context.arc(facing === 1 ? x + length - 4 : x + 4, y + 24, 3, 0, Math.PI * 2);
  context.fill();
}

function lane(context: CanvasRenderingContext2D, of: Lane, row: number, y: number, ms: number, colors: GameColors) {
  if (of.kind === 'grass') grass(context, row, y, colors);
  else if (of.kind === 'road') road(context, y, colors);
  else slush(context, of, y, ms, colors);
  for (const thing of laneThings(of, ms)) {
    if (of.kind === 'water') floe(context, thing.x, thing.width, y, colors);
    else if (thing.width > cell) shuttle(context, thing.x, thing.width, y, of.direction, colors);
    else bike(context, thing.x, y, of.direction, colors);
  }
}

/** Where Krill is drawn: partway along his last hop, a little up in the air in the middle of it. */
function krillAt(state: CrossingState): Readonly<{ x: number; row: number; lift: number; squash: number }> {
  const done = Math.min(1, state.sinceHop / CROSSING.hopMs);
  const eased = 1 - (1 - done) ** 2;
  const landing = state.sinceHop - CROSSING.hopMs;
  return {
    x: state.hopFrom.x + (state.x - state.hopFrom.x) * eased,
    row: state.hopFrom.row + (state.row - state.hopFrom.row) * eased,
    lift: Math.sin(Math.PI * done) * HOP_HEIGHT,
    squash: landing >= 0 && landing < SQUASH_MS ? 0.12 * (1 - landing / SQUASH_MS) : 0,
  };
}

/** How far through going down he is, from 0 to 1, eased so it starts quick and settles. */
const downBy = (since: number) => 1 - (1 - Math.min(1, since / CROSSING.deathMs)) ** 3;

/** Krill hit on a road: squashed flat and toppling onto his side. */
function knockedDown(context: CanvasRenderingContext2D, art: HTMLImageElement, box: Box, since: number) {
  const done = downBy(since);
  const flat = 1 - done * 0.55;
  const wide = 1 + done * 0.3;
  const squashed = {
    x: box.x - (box.width * (wide - 1)) / 2,
    y: box.y + box.height * (1 - flat),
    width: box.width * wide,
    height: box.height * flat,
  };
  drawMascot(context, art, squashed, done * (Math.PI / 2));
}

/** Krill in the slush: sinking below the surface of his row and fading, with rings spreading out from him. */
function sinking(
  context: CanvasRenderingContext2D,
  art: HTMLImageElement,
  box: Box,
  rowTop: number,
  since: number,
  colors: GameColors,
) {
  // He sinks steadily the whole time and only fades near the end, so the fall reads before he's gone.
  const sunk = Math.min(1, since / CROSSING.deathMs);
  const done = downBy(since);
  context.save();
  context.beginPath();
  context.rect(0, rowTop, width, cell - 6);
  context.clip();
  context.globalAlpha = 1 - sunk ** 3;
  drawMascot(context, art, { ...box, y: box.y + sunk * cell * 0.85 });
  context.restore();

  context.save();
  context.strokeStyle = colors.sky;
  context.lineWidth = 2;
  const middle = box.x + box.width / 2;
  for (const delay of [0, 0.25]) {
    const ring = Math.max(0, done - delay) / (1 - delay);
    if (ring <= 0) continue;
    context.globalAlpha = 0.8 * (1 - ring);
    context.beginPath();
    context.ellipse(middle, rowTop + cell - 10, 6 + ring * 26, 3 + ring * 8, 0, 0, Math.PI * 2);
    context.stroke();
  }
  context.restore();
}

function draw(state: CrossingState, { context, art, colors }: Paint) {
  fillWorld(context, width, height, colors.board);
  const first = Math.floor(state.view);
  const rowsOnScreen = Math.ceil(height / cell) + 2;
  for (let row = first; row < first + rowsOnScreen; row += 1) {
    lane(context, laneAt(state.seed, row), row, rowTop(row, state.view), state.ms, colors);
  }

  const krill = krillAt(state);
  const top = rowTop(krill.row, state.view);
  const size = cell - 2;
  if (state.dead) {
    const box = { x: krill.x + 1, y: top + cell - 3 - size, width: size, height: size };
    if (state.dead.cause === 'road') {
      shadow(context, krill.x + cell / 2, top + cell - 4, cell * 0.8, colors.ink, 0.55);
      knockedDown(context, art.krill, box, state.dead.since);
    } else {
      sinking(context, art.krill, box, top, state.dead.since, colors);
    }
    return;
  }
  shadow(context, krill.x + cell / 2, top + cell - 4, cell * 0.7, colors.ink, 0.55);
  const squashed = { width: size * (1 + krill.squash), height: size * (1 - krill.squash) };
  drawMascot(context, art.krill, {
    x: krill.x + cell / 2 - squashed.width / 2,
    y: top + cell - 3 - squashed.height - krill.lift,
    width: squashed.width,
    height: squashed.height,
  });
}

const KEYS: Readonly<Record<string, CrossingCommand>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** A swipe hops the way it went; a tap hops up. */
function swipe(phase: PointerPhase, at: Point, from: Point): CrossingCommand | null {
  if (phase !== 'up') return null;
  const dx = at.x - from.x;
  const dy = at.y - from.y;
  if (Math.hypot(dx, dy) < SWIPE) return 'up';
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

export const cartridge: Cartridge = {
  newRun: (seed) => makeSession(KRILL_CROSSING, { draw, key: (key) => KEYS[key] ?? null, pointer: swipe }, seed),
};
