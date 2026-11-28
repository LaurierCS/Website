/**
 * Framing a logo: showing just the framed part of it before it's saved (the part the cropper reports, in
 * percentages of the picture), the zoom that fits it whole, and snapping it to the middle as it's dragged.
 */

/** The part of the picture kept, as the cropper reports it: percentages of its width and height. */
export type LogoArea = Readonly<{ x: number; y: number; width: number; height: number }>;

/** Where to place the whole picture so only `area` shows through a box with `overflow: hidden`. */
export function framedPictureStyle(area: LogoArea) {
  return {
    width: `${(100 * 100) / area.width}%`,
    height: `${(100 * 100) / area.height}%`,
    left: `${(-area.x * 100) / area.width}%`,
    top: `${(-area.y * 100) / area.height}%`,
  } as const;
}

type Size = Readonly<{ width: number; height: number }>;
type Point = Readonly<{ x: number; y: number }>;
type Snap = Readonly<{ position: Point; snapped: Readonly<{ x: boolean; y: boolean }> }>;

/**
 * The zoom that fits the whole logo inside the frame, for the logo's size on screen at zoom 1 (`media`) and the
 * frame's (`frame`). Never above 1: a logo that's already inside the frame isn't blown up.
 */
export function fitZoom(media: Size, frame: Size): number {
  return Math.min(1, frame.width / media.width, frame.height / media.height);
}

/** How close to the middle, in screen pixels, a dragged logo snaps to it. */
const SNAP_PX = 8;

/**
 * Where a dragged logo lands: on the middle across or down when it's let within a few pixels of it, so centring it
 * takes no fiddling. `snapped` says which way it was caught, for the guide lines.
 */
export function snapToCentre(position: Point): Snap {
  const x = Math.abs(position.x) < SNAP_PX;
  const y = Math.abs(position.y) < SNAP_PX;
  return { position: { x: x ? 0 : position.x, y: y ? 0 : position.y }, snapped: { x, y } };
}
