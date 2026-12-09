/**
 * Drawing that every arcade.exe game shares: the board behind it, a dashed line of code to stand on, a mascot at
 * its true shape, a shadow under something, and text in the brand's display font.
 */
import type { Box } from '../../lib/games/game';

export const DISPLAY_FONT = '"Dosis Variable", "Dosis", system-ui, sans-serif';

/** The whole world in `color`. */
export function fillWorld(context: CanvasRenderingContext2D, width: number, height: number, color: string): void {
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
}

/** A dashed line across at `y`; `slide` moves the dashes left by that much, so the line can run past. */
export function dashedLine(
  context: CanvasRenderingContext2D,
  y: number,
  width: number,
  color: string,
  slide = 0,
): void {
  context.save();
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.setLineDash([10, 8]);
  context.lineDashOffset = slide;
  context.beginPath();
  context.moveTo(0, y);
  context.lineTo(width, y);
  context.stroke();
  context.restore();
}

export function roundBox(context: CanvasRenderingContext2D, box: Box, radius: number, color: string): void {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(box.x, box.y, box.width, box.height, radius);
  context.fill();
}

/** A soft oval shadow centred on `x`, `y`, as wide as `width`; `strength` from 0 (none) to 1. */
export function shadow(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  color: string,
  strength = 0.45,
): void {
  context.save();
  context.globalAlpha = strength;
  context.fillStyle = color;
  context.beginPath();
  context.ellipse(x, y, width / 2, width / 7, 0, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/**
 * `image` fitted inside `box` at its own shape, sitting on the box's bottom, turned by `turn` radians about its
 * middle. The mascot pictures face left, so a game where they run or fly right sets `facingRight` to mirror them.
 * Nothing is drawn until the picture has loaded.
 */
export function drawMascot(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  box: Box,
  turn = 0,
  facingRight = false,
): void {
  if (!image.complete || image.naturalWidth === 0) return;
  const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.save();
  context.translate(box.x + box.width / 2, box.y + box.height - height / 2);
  context.rotate(turn);
  if (facingRight) context.scale(-1, 1);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  context.restore();
}

/**
 * Part of a mascot picture, `part` (as shares of the picture's width and height), drawn `size` across with its
 * middle on `middle` and turned by `turn` radians about that middle. For a mascot that spins, like Doug as a ball:
 * the pictures have room around the character, so turning the whole picture would swing him round off-centre.
 */
export function drawMascotPart(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  part: Box,
  middle: Readonly<{ x: number; y: number }>,
  size: number,
  turn: number,
  facingRight = false,
): void {
  if (!image.complete || image.naturalWidth === 0) return;
  const source = {
    x: part.x * image.naturalWidth,
    y: part.y * image.naturalHeight,
    width: part.width * image.naturalWidth,
    height: part.height * image.naturalHeight,
  };
  const scale = size / Math.max(source.width, source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  context.save();
  context.translate(middle.x, middle.y);
  context.rotate(turn);
  if (facingRight) context.scale(-1, 1);
  const { x, y, width: across, height: down } = source;
  context.drawImage(image, x, y, across, down, -width / 2, -height / 2, width, height);
  context.restore();
}

export function label(
  context: CanvasRenderingContext2D,
  text: string,
  at: Readonly<{ x: number; y: number }>,
  size: number,
  color: string,
): void {
  context.fillStyle = color;
  context.font = `800 ${size}px ${DISPLAY_FONT}`;
  context.textBaseline = 'bottom';
  context.fillText(text, at.x, at.y);
}

/** `value` wrapped into 0 up to `size`, for scenery that slides past and comes round again. */
export function wrap(value: number, size: number): number {
  return ((value % size) + size) % size;
}
