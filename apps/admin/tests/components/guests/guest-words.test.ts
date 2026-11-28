import { deleteDetail, spokeLine, usesLine } from '../../../src/components/guests/guest-words';

describe('usesLine', () => {
  it.each([
    [1, 1, '1 event · 1 photo'],
    [0, 3, '0 events · 3 photos'],
  ])('counts %i events and %i photos as %j', (events, photos, line) => {
    expect(usesLine(events, photos)).toBe(line);
  });
});

describe('deleteDetail', () => {
  it.each([
    [1, 2, 'They come off 1 event and 2 photos.'],
    [0, 1, 'They come off 1 photo.'],
    [2, 0, 'They come off 2 events.'],
  ])('says what %i events and %i photos come off', (events, photos, detail) => {
    expect(deleteDetail(events, photos)).toBe(detail);
  });

  it('says nothing extra for a guest in nothing', () => {
    expect(deleteDetail(0, 0)).toBeUndefined();
  });
});

describe('spokeLine', () => {
  it('says when they last spoke', () => {
    expect(spokeLine('2026-11-19')).toBe('Spoke Nov 19, 2026');
  });

  it('says when they are on no event yet', () => {
    expect(spokeLine(null)).toBe('No event yet');
  });
});
