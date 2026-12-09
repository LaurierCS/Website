/**
 * Coco Flap on the screen: library shelves sliding by behind, stacks of textbooks from the ceiling and the floor,
 * each with a shelf board at the gap, and Coco tilting up as she flaps and down as she sinks. Space, Enter or the
 * up arrow flaps, and so does a tap.
 */
import { COCO_FLAP, FLAP, type FlapCommand, flapCocoBox, type FlapState, stackBoxes } from '../../lib/games/coco-flap';
import type { Box } from '../../lib/games/game';
import { type Cartridge, type GameColors, makeSession, type Paint } from '../../lib/games/session';
import { drawMascot, fillWorld, roundBox, wrap } from './draw';

const BOOK = 15;
// Each spine's colour, with the darker one its bands are printed in.
const SPINES = [
  ['orange', 'orangeInk'],
  ['sky', 'blueInk'],
  ['yellow', 'yellowInk'],
  ['pink', 'pinkInk'],
] as const;
// The shelves far behind, sliding at a third of the stacks' speed and coming round every `every`.
const SHELVES = { boards: [96, 196], every: 420, pace: 0.35 } as const;
const BOARD = 6;

/** Shelves of faint book spines in the distance. */
function shelves(context: CanvasRenderingContext2D, distance: number, colors: GameColors) {
  const shift = wrap(distance * SHELVES.pace, SHELVES.every);
  context.save();
  context.globalAlpha = 0.35;
  for (const board of SHELVES.boards) {
    context.fillStyle = colors.line;
    context.fillRect(0, board, FLAP.width, 3);
    context.fillStyle = colors.chip;
    for (let copy = 0; copy < 3; copy += 1) {
      let x = copy * SHELVES.every - shift;
      for (let spine = 0; spine < 26; spine += 1) {
        const width = 8 + ((spine * 5 + board) % 7);
        const height = 34 + ((spine * 11 + board) % 22);
        // A gap on the shelf now and then, like a book someone borrowed.
        if (spine % 9 !== 4) context.fillRect(x, board - height, width, height);
        x += width + 2;
      }
    }
  }
  context.restore();
}

/** One book lying flat: its spine, two printed bands near the ends and a title line between them. */
function book(context: CanvasRenderingContext2D, box: Box, index: number, colors: GameColors) {
  const [face, ink] = SPINES[index % SPINES.length] ?? SPINES[0];
  roundBox(context, box, 3, colors[face]);
  context.fillStyle = colors[ink];
  context.fillRect(box.x + 5, box.y, 3, box.height);
  context.fillRect(box.x + box.width - 8, box.y, 3, box.height);
  context.globalAlpha = 0.7;
  context.fillStyle = colors.paper;
  context.fillRect(box.x + box.width / 2 - 9 + (index % 3) * 2, box.y + box.height / 2 - 1, 14, 2);
  context.globalAlpha = 1;
}

/** A stack of books filling `box`, each nudged a little off the one under it, with a shelf board at the gap. */
function stack(context: CanvasRenderingContext2D, box: Box, colors: GameColors, fromTop: boolean) {
  const count = Math.ceil(box.height / BOOK);
  for (let index = 0; index < count; index += 1) {
    const y = fromTop ? box.y + box.height - BOARD - (index + 1) * BOOK : box.y + BOARD + index * BOOK;
    const nudge = index % 2 === 0 ? -3 : 3;
    book(context, { x: box.x + nudge, y: y + 1, width: box.width, height: BOOK - 2 }, index, colors);
  }
  const boardY = fromTop ? box.y + box.height - BOARD : box.y;
  roundBox(context, { x: box.x - 6, y: boardY, width: box.width + 12, height: BOARD }, 2, colors.raised);
  context.fillStyle = colors.line;
  context.fillRect(box.x - 6, fromTop ? boardY + BOARD - 1 : boardY, box.width + 12, 1);
}

function draw(state: FlapState, { context, art, colors }: Paint) {
  fillWorld(context, FLAP.width, FLAP.height, colors.board);
  shelves(context, state.distance, colors);
  for (const each of state.stacks) {
    const [top, bottom] = stackBoxes(each);
    stack(context, top, colors, true);
    stack(context, bottom, colors, false);
  }
  // Nose up while rising, down while sinking.
  const tilt = Math.max(-0.4, Math.min(0.6, state.fall / 900));
  drawMascot(context, art.coco, flapCocoBox(state), tilt, true);
}

const flap = (key: string): FlapCommand | null => ([' ', 'Enter', 'ArrowUp'].includes(key) ? 'flap' : null);

export const cartridge: Cartridge = {
  newRun: (seed) =>
    makeSession(COCO_FLAP, { draw, key: flap, pointer: (phase) => (phase === 'down' ? 'flap' : null) }, seed),
};
