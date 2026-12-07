/**
 * Where everything sits in the call window's crew-cam, as percentages of the picture, measured from the Figma design
 * (a 390 × 312 webcam). The trio at the laptop is the clubhouse's own pieces, moved and shrunk to where the design
 * seats them, so they nod while they type just like in the clubhouse.
 */
import type { Typist } from '../../content/home';
import {
  ROOM_PIECES,
  TYPING_BUBBLE_POINTS,
  type RoomPiece,
  type RoomPoint,
  type RoomSpot,
} from '../hero/clubhouse-layout';

const CAM = { width: 390, height: 312 } as const;
// The clubhouse room the pieces are measured in.
const ROOM = { width: 600, height: 640 } as const;

// The trio's box in the clubhouse (its left and top edges, in percent, and its width), and where the design puts
// that box in the crew-cam, in pixels.
const TRIO_IN_ROOM = { left: 17.2, top: 32, width: 60 } as const;
const TRIO_IN_CAM = { left: 91.06, top: 121.58, width: 188.93 } as const;

const SCALE = TRIO_IN_CAM.width / ((TRIO_IN_ROOM.width / 100) * ROOM.width);

const percent = (value: number, of: number) => Math.round((value / of) * 10000) / 100;

/** A point in the clubhouse room as the same point in the crew-cam. */
export function camPoint(point: RoomPoint): RoomPoint {
  const x = TRIO_IN_CAM.left + (((point.left - TRIO_IN_ROOM.left) / 100) * ROOM.width) * SCALE;
  const y = TRIO_IN_CAM.top + (((point.top - TRIO_IN_ROOM.top) / 100) * ROOM.height) * SCALE;
  return { left: percent(x, CAM.width), top: percent(y, CAM.height) };
}

/** A spot in the clubhouse room as the same spot in the crew-cam. */
export function camSpot(spot: RoomSpot): RoomSpot {
  const corner = camPoint(spot);
  return { ...corner, width: percent((spot.width / 100) * ROOM.width * SCALE, CAM.width) };
}

/** The mascots and the laptop they share, back to front. The clubhouse's other pieces stay in the clubhouse. */
export const CAM_PIECES: readonly RoomPiece[] = ROOM_PIECES.filter((piece) => piece.typist).map((piece) => ({
  ...piece,
  spot: camSpot(piece.spot),
}));

/** Just above each mascot's head: the bottom middle of their "…" bubble while they type. */
export const CAM_BUBBLE_POINTS: Readonly<Record<Typist, RoomPoint>> = {
  doug: camPoint(TYPING_BUBBLE_POINTS.doug),
  coco: camPoint(TYPING_BUBBLE_POINTS.coco),
  krill: camPoint(TYPING_BUBBLE_POINTS.krill),
};

/**
 * The poster on the right-hand wall: its top-left corner, width and height (in percent of the crew-cam), and how
 * far the wall slopes, as the angle its top edge climbs at from the corner. The design's frame is 53 wide; the
 * poster keeps a print's 4:5 shape inside it, centred on the frame's 79-tall edge, so a whole poster shows.
 */
const POSTER = { left: 253, frameTop: 66, frameHeight: 79.23, width: 53 } as const;
const posterHeight = POSTER.width * 1.25;

export const POSTER_ON_WALL = {
  left: percent(POSTER.left, CAM.width),
  top: percent(POSTER.frameTop + (POSTER.frameHeight - posterHeight) / 2, CAM.height),
  width: percent(POSTER.width, CAM.width),
  height: percent(posterHeight, CAM.height),
  slope: Math.round(((Math.atan(32.77 / 53) * 180) / Math.PI) * 10) / 10,
} as const;

/** The camera on the floor in front of the trio. */
export const CAMERA_SPOT: RoomSpot = {
  left: percent(287, CAM.width),
  top: percent(214, CAM.height),
  width: percent(40, CAM.width),
};
