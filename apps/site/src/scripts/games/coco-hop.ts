/**
 * Coco Hop on the screen: faint lines of code sliding by far behind, never the same twice, the dashed line of
 * code she runs on sliding under her with grit along it, the brackets coming at her and comments floating at
 * her, and Coco leaning back as she hops, crouched low as she ducks, with a puff of dust where she lands. Space,
 * Enter or the up arrow hops and holding the down arrow ducks; a tap hops and a swipe down, held, ducks.
 */
import { between, type Point, roll } from '../../lib/games/game';
import {
  COCO_HOP,
  cocoBox,
  HOP,
  type HopCommand,
  type HopState,
  isLow,
  OBSTACLE_KINDS,
  obstacleBox,
} from '../../lib/games/coco-hop';
import {
  type Cartridge,
  type GameColors,
  makeSession,
  type Paint,
  type PointerPhase,
} from '../../lib/games/session';
import { dashedLine, drawMascot, fillWorld, label, shadow, wrap } from './draw';

// Comments are green, like comments in a code editor.
const OBSTACLE_COLORS = { braces: 'pink', semicolon: 'yellow', tag: 'sky', comment: 'live' } as const;
// The code behind her, sliding at a fifth of her speed, in blocks a little wider than a few words. Each block is
// made up from its number, so the same stretch always looks the same but no two stretches match.
const BACKDROP = { top: 30, lineGap: 22, lines: 8, block: 150, pace: 0.2 } as const;
const DUST_MS = 240;
// How far a finger has to slide down to duck.
const SWIPE = 24;

/** The words on one line of one block of the far code: where each starts and how wide it is, and its colour. */
function blockLine(block: number, line: number) {
  let { seed } = roll(block * 7919 + line * 104729);
  const next = () => {
    const rolled = roll(seed);
    seed = rolled.seed;
    return rolled.value;
  };
  // Some lines are blank, like code between blocks.
  if (next() < 0.22) return [];
  let x = 12 + Math.floor(next() * 4) * 16;
  const words = [];
  for (let count = 1 + Math.floor(next() * 3); count > 0 && x < BACKDROP.block - 26; count -= 1) {
    // Kept inside the block, with room before the next one starts.
    const width = Math.min(Math.round(between(next(), 18, 64)), BACKDROP.block - 8 - x);
    words.push({ x, width, keyword: next() < 0.2 });
    x += width + 8 + Math.round(next() * 6);
  }
  return words;
}

/** Faint lines of code in the distance, block by block as they slide past. */
function backdrop(context: CanvasRenderingContext2D, distance: number, colors: GameColors) {
  const travelled = distance * BACKDROP.pace;
  const first = Math.floor(travelled / BACKDROP.block);
  context.save();
  context.globalAlpha = 0.28;
  for (let block = first; block * BACKDROP.block - travelled < HOP.width; block += 1) {
    const left = block * BACKDROP.block - travelled;
    for (let line = 0; line < BACKDROP.lines; line += 1) {
      const y = BACKDROP.top + line * BACKDROP.lineGap;
      for (const word of blockLine(block, line)) {
        context.fillStyle = word.keyword ? colors.blue : colors.line;
        context.beginPath();
        context.roundRect(left + word.x, y, word.width, 6, 3);
        context.fill();
      }
    }
  }
  context.restore();
}

/** Grit under the line she runs on, going by at her speed. */
function grit(context: CanvasRenderingContext2D, distance: number, colors: GameColors) {
  context.fillStyle = colors.line;
  for (let speck = 0; speck < 26; speck += 1) {
    const x = wrap(speck * 53 - distance, HOP.width + 40) - 20;
    const y = HOP.ground + 14 + ((speck * 7) % 4) * 8;
    context.fillRect(x, y, 2 + (speck % 3), 2);
  }
}

/** A puff of dust behind her feet just after she lands, spreading and fading. */
function dust(context: CanvasRenderingContext2D, sinceLanding: number, colors: GameColors) {
  if (sinceLanding >= DUST_MS) return;
  const done = sinceLanding / DUST_MS;
  context.save();
  context.globalAlpha = 0.5 * (1 - done);
  context.fillStyle = colors.muted;
  for (const [dx, size] of [[-4, 5], [6, 4], [-14, 3]] as const) {
    context.beginPath();
    context.arc(HOP.coco.x + dx - done * 14, HOP.ground - 4 - done * 6, size + done * 4, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

/** Coco: leaning back in the air, crouched low and forward while ducking, upright running. */
function coco(context: CanvasRenderingContext2D, state: HopState, image: HTMLImageElement) {
  const box = cocoBox(state);
  if (!isLow(state)) {
    drawMascot(context, image, box, state.lift > 0 ? -0.18 : 0, true);
    return;
  }
  // Her standing picture, pressed down into the crouch's box from her feet, and tipped forward.
  const { width, height } = HOP.coco;
  context.save();
  context.translate(box.x + box.width / 2, HOP.ground);
  context.scale(box.width / width, box.height / height);
  drawMascot(context, image, { x: -width / 2, y: -height, width, height }, 0.12, true);
  context.restore();
}

function draw(state: HopState, { context, art, colors }: Paint) {
  fillWorld(context, HOP.width, HOP.height, colors.board);
  backdrop(context, state.distance, colors);
  dashedLine(context, HOP.ground + 2, HOP.width, colors.line, state.distance);
  grit(context, state.distance, colors);

  for (const obstacle of state.obstacles) {
    const box = obstacleBox(obstacle);
    // A floating comment's shadow is fainter the higher it floats.
    const strength = obstacle.float > 0 ? 0.2 : 0.45;
    shadow(context, box.x + box.width / 2, HOP.ground + 2, box.width + 6, colors.ink, strength);
    const color = colors[OBSTACLE_COLORS[obstacle.kind]];
    label(context, OBSTACLE_KINDS[obstacle.kind].text, { x: box.x, y: box.y + box.height + 4 }, box.height, color);
  }

  const box = cocoBox(state);
  // Her shadow stays on the ground and shrinks as she rises.
  const high = Math.min(1, state.lift / 120);
  const middle = box.x + box.width / 2;
  shadow(context, middle, HOP.ground + 2, box.width * (1 - high * 0.5), colors.ink, 0.5 - high * 0.3);
  dust(context, state.sinceLanding, colors);
  coco(context, state, art.coco);
}

function key(name: string): HopCommand | null {
  if ([' ', 'Enter', 'ArrowUp'].includes(name)) return 'hop';
  return name === 'ArrowDown' ? 'duck' : null;
}

const keyUp = (name: string): HopCommand | null => (name === 'ArrowDown' ? 'stand' : null);

/** A tap hops; sliding down while pressed ducks, and lifting the finger stands her up. */
function pointer(phase: PointerPhase, at: Point, from: Point): HopCommand | null {
  if (phase === 'down') return 'hop';
  if (phase === 'up') return 'stand';
  return at.y - from.y > SWIPE ? 'duck' : null;
}

export const cartridge: Cartridge = {
  newRun: (seed) => makeSession(COCO_HOP, { draw, key, keyUp, pointer }, seed),
};
