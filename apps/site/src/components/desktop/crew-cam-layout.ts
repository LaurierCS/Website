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

/** A box in the crew-cam: its top-left corner, width and height, in percent of the webcam. */
export type CamBox = { left: number; top: number; width: number; height: number };

const camBox = (left: number, top: number, width: number, height: number): CamBox => ({
  left: percent(left, CAM.width),
  top: percent(top, CAM.height),
  width: percent(width, CAM.width),
  height: percent(height, CAM.height),
});

/**
 * Something flat in the room, as the box it would be if it faced the camera plus the angle it slopes at from its
 * top-left corner, so a picture skewed by that angle lies on the face the room picture draws. Every face in the
 * room's drawing slopes at 30 degrees: the left-hand wall climbs to the right (the TV), the right-hand wall and the
 * arcade cabinet's front fall to the right (the poster, the arcade's screen).
 */
export type OnFace = { box: CamBox; slope: number };

/**
 * The poster on the right-hand wall, in a print's 4:5 shape, centred on the glow the room picture draws behind it
 * (whose middle is at 274.9, 121.8).
 */
const POSTER = { width: 56, height: 70 } as const;
const posterRise = POSTER.width * Math.tan(Math.PI / 6);

export const POSTER_ON_WALL: OnFace = {
  box: camBox(
    274.9 - POSTER.width / 2,
    121.8 - (POSTER.height + posterRise) / 2,
    POSTER.width,
    POSTER.height,
  ),
  slope: 30,
};

export const TV_SCREEN: OnFace = { box: camBox(57.41, 116.56, 59.02, 38), slope: -30 };
export const ARCADE_SCREEN: OnFace = { box: camBox(309.78, 169.35, 15.75, 16), slope: 30 };

/**
 * The room picture is 330 tall, taller than the webcam, so its floor's front edge isn't cut off. The design's room
 * runs from its ceiling's corner (18 down) to the front of its floor (317, past the webcam's bottom edge), so the
 * whole scene is shrunk and moved up until that span sits in the middle, clear of the name plate in the corner.
 * The picture's own background is the frame's colour, so its edges don't show.
 */
const ROOM_PICTURE_HEIGHT = 330;
const SCENE = { top: 18, bottom: 317, scale: 0.9 } as const;
const sceneMiddle = CAM.height / 2 + ((SCENE.top + SCENE.bottom) / 2 - CAM.height / 2) * SCENE.scale;

export const SCENE_FIT = {
  /** The room picture's height, in percent of the webcam's. */
  roomHeight: percent(ROOM_PICTURE_HEIGHT, CAM.height),
  scale: SCENE.scale,
  shift: percent(CAM.height / 2 - sceneMiddle, CAM.height),
} as const;
