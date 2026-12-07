import { describe, expect, it } from 'vitest';
import { CAM_BUBBLE_POINTS, CAM_PIECES, camPoint } from '../../src/components/desktop/crew-cam-layout';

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
});
