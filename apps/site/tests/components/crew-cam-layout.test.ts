import { describe, expect, it } from 'vitest';
import {
  ARCADE_SCREEN,
  CAM_BUBBLE_POINTS,
  CAM_PIECES,
  camPoint,
  POSTER_ON_WALL,
  TV_SCREEN,
} from '../../src/components/desktop/crew-cam-layout';

describe('the crew-cam layout', () => {
  it("puts the trio's corner where the Figma webcam seats it", () => {
    // The clubhouse trio's top-left corner lands at (91.06, 121.58) in the 390 × 312 webcam.
    expect(camPoint({ left: 17.2, top: 32 })).toEqual({ left: 23.35, top: 38.97 });
  });

  it("puts Doug's typing bubble over his head, where the design draws it", () => {
    // The design's bubble sits centred at about (189, 132) in the webcam.
    expect(CAM_BUBBLE_POINTS.doug.left).toBeCloseTo((189.3 / 390) * 100, 0);
    expect(CAM_BUBBLE_POINTS.doug.top).toBeCloseTo((132.3 / 312) * 100, 0);
  });

  it('brings the three mascots and their laptop, and nothing else from the clubhouse', () => {
    expect(CAM_PIECES.map((piece) => piece.name)).toEqual(['Coco', 'Doug', 'Laptop', 'Krill']);
  });

  it('hangs the poster on the right-hand wall, sloped with it, over the glow the room draws behind it', () => {
    expect(POSTER_ON_WALL.slope).toBe(30);
    const { left, top, width, height } = POSTER_ON_WALL.box;
    // Its middle, counting the wall's slope across its width, is the glow's middle at (274.9, 121.8).
    expect(((left + width / 2) / 100) * 390).toBeCloseTo(274.9, 0);
    const rise = ((width / 100) * 390 * Math.tan(Math.PI / 6)) / 312 * 100;
    expect(((top + (height + rise) / 2) / 100) * 312).toBeCloseTo(121.8, 0);
  });

  it('slopes the TV screen up along the left wall and the arcade screen down along the cabinet', () => {
    expect(TV_SCREEN).toEqual({ box: { left: 14.72, top: 37.36, width: 15.13, height: 12.18 }, slope: -30 });
    expect(ARCADE_SCREEN).toEqual({ box: { left: 79.43, top: 54.28, width: 4.04, height: 5.13 }, slope: 30 });
  });
});
