import { fitZoom, framedPictureStyle, snapToCentre } from '../../../src/components/guests/logo-frame';

describe('framedPictureStyle', () => {
  it('shows the whole picture when the whole picture is framed', () => {
    expect(framedPictureStyle({ x: 0, y: 0, width: 100, height: 100 })).toEqual({
      width: '100%',
      height: '100%',
      left: '0%',
      top: '0%',
    });
  });

  it('enlarges and shifts the picture so only the framed part fills the box', () => {
    expect(framedPictureStyle({ x: 25, y: 10, width: 50, height: 80 })).toEqual({
      width: '200%',
      height: '125%',
      left: '-50%',
      top: '-12.5%',
    });
  });
});

describe('fitZoom', () => {
  it('shrinks a long wordmark until the whole of it fits a round frame', () => {
    expect(fitZoom({ width: 400, height: 50 }, { width: 200, height: 200 })).toBe(0.5);
  });

  it('shrinks a tall logo by its height', () => {
    expect(fitZoom({ width: 100, height: 400 }, { width: 300, height: 100 })).toBe(0.25);
  });

  it('leaves a logo that already fits at its own size', () => {
    expect(fitZoom({ width: 100, height: 60 }, { width: 300, height: 100 })).toBe(1);
  });
});

describe('snapToCentre', () => {
  it('catches a logo let go just off the middle', () => {
    expect(snapToCentre({ x: 5, y: -7 })).toEqual({ position: { x: 0, y: 0 }, snapped: { x: true, y: true } });
  });

  it('leaves it where it is when it is further away, one way at a time', () => {
    expect(snapToCentre({ x: 40, y: 3 })).toEqual({ position: { x: 40, y: 0 }, snapped: { x: false, y: true } });
  });
});
