/**
 * The site's brand images by name. Components use these names instead of file paths, so a new or replaced image
 * is a file in this folder plus, at most, one entry here.
 */
import type { ImageMetadata } from 'astro';
import crewCamArcadeLoop from './crew-cam/arcade-loop.png';
import crewCamPoster from './crew-cam/default-poster.webp';
import crewCamLights from './crew-cam/room-lights.webp';
import crewCamRoom from './crew-cam/room.webp';
import crewCamTvLoop from './crew-cam/tv-loop.png';
import asterisk from './doodles/asterisk.svg';
import brackets from './doodles/brackets.svg';
import jumps from './doodles/jumps.svg';
import loops from './doodles/loops.svg';
import spark from './doodles/spark.svg';
import star13 from './doodles/star-13.svg';
import star4 from './doodles/star-4.svg';
import coco from './mascots/coco.png';
import doug from './mascots/doug.png';
import dougSuit from './mascots/doug-suit.png';
import couchCoco from './mascots/couch/coco.png';
import couchDoug from './mascots/couch/doug.png';
import couchKrill from './mascots/couch/krill.png';
import krill from './mascots/krill.png';
import krillStamp from './mascots/krill-stamp.png';
import raveCoco from './mascots/rave/coco.png';
import raveDoug from './mascots/rave/doug.png';
import raveKrill from './mascots/rave/krill.png';
import runCoco from './mascots/run/coco.png';
import runDoug from './mascots/run/doug.png';
import runKrill from './mascots/run/krill.png';
import cocoFace from './mascots/faces/coco.png';
import dougFace from './mascots/faces/doug.png';
import krillFace from './mascots/faces/krill.png';
import camera from './objects/camera.png';
import paperPlane from './objects/paper-plane.png';
import sharedLaptop from './objects/shared-laptop.png';
import plusBlock from './objects/plus-block.png';
import roomFloor from './objects/room-floor.svg';

/**
 * Doug, Coco and Krill crowded around the laptop, as in the "Mascot trio with Krill" picture, each on their own
 * so each can move by themselves. The laptop they share is its own picture (`OBJECTS.sharedLaptop`).
 */
export const MASCOTS = { coco, doug, krill } as const;
export type MascotName = keyof typeof MASCOTS;

/** Krill, who runs the LCS ticket booth in "Coming up", peeking out from behind it with the "Next up" stamp. */
export const BOOTH_KRILL = krillStamp;

/**
 * The three on the couch beside the team credits, in their movie night 3D glasses: `seated` from behind, facing
 * the credits, and `running` from the front, facing right, for when they get up and run off to the concert.
 */
export const COUCH_CREW = {
  doug: { seated: couchDoug, running: runDoug },
  coco: { seated: couchCoco, running: runCoco },
  krill: { seated: couchKrill, running: runKrill },
} as const satisfies Record<MascotName, Readonly<{ seated: ImageMetadata; running: ImageMetadata }>>;

/** The three dressed for the concert (shutter shades, a gold chain, glow sticks), crowd-surfing over the crowd. */
export const RAVE_MASCOTS = { coco: raveCoco, doug: raveDoug, krill: raveKrill } as const satisfies Record<
  MascotName,
  ImageMetadata
>;

/** Doug dressed up for Meet the Professionals, on the ask for its next speakers. */
export const DOUG_IN_A_SUIT = dougSuit;

/** Each mascot on their own, small: their avatar in the about window's group chat, and stickers on event days. */
export const MASCOT_FACES = { doug: dougFace, coco: cocoFace, krill: krillFace } as const;

/**
 * The brand doodles, from the Figma asset library, for the edges of each section (`components/ui/Doodles`).
 * Drawn as inline SVGs, so they stay sharp at any size.
 */
export const DOODLES = { asterisk, brackets, jumps, loops, spark, star13, star4 } as const;
export type DoodleName = keyof typeof DOODLES;

/** Things in the scenes. The camera is the one Doug photographs the Meet the Professionals speakers with. */
export const OBJECTS = { camera, paperPlane, plusBlock, sharedLaptop } as const;
export type ObjectName = keyof typeof OBJECTS;

/** The clubhouse's isometric floor, drawn as an inline SVG so it stays sharp at any size. */
export const ROOM_FLOOR = roomFloor;

/**
 * The desktop hero's crew-cam, from the Figma design: the clubhouse corner without its lights, the LED strips on
 * their own (see-through, so they can change colour over the room), the 8-bit loops on its TV and arcade machine
 * (four frames side by side, one pixel per pixel), and the poster on its wall until an exec chooses another in the
 * admin.
 */
export const CREW_CAM = {
  room: crewCamRoom,
  lights: crewCamLights,
  tvLoop: crewCamTvLoop,
  arcadeLoop: crewCamArcadeLoop,
  defaultPoster: crewCamPoster,
} as const;

const letterFiles = import.meta.glob<ImageMetadata>('./letters/*.png', { eager: true, import: 'default' });

/** Scrapbook letter images by upper-case letter. Adding a letter is dropping its `.png` into `letters/`. */
export const SCRAPBOOK_LETTERS: ReadonlyMap<string, ImageMetadata> = new Map(
  Object.entries(letterFiles).map(([path, image]) => {
    const letter = path.slice(path.lastIndexOf('/') + 1, -'.png'.length);
    return [letter, image];
  }),
);
