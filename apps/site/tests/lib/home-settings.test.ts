import { describe, expect, it } from 'vitest';
import { toHomeSettings } from '../../src/lib/home-settings';

const ROW = {
  drawing_on: true,
  sticky_lines: ['Go to Game Night', 'Update my resume', 'Create connections'],
  room_poster_path: null,
};

/** Stands in for the site bucket: a poster's path becomes an address under it. */
const inBucket = (path: string) => `https://example.supabase.co/storage/v1/object/public/site-media/${path}`;

describe('toHomeSettings', () => {
  it("reads the settings, with no poster meaning the site's own", () => {
    expect(toHomeSettings(ROW, inBucket)).toEqual({
      drawingOn: true,
      stickyLines: ['Go to Game Night', 'Update my resume', 'Create connections'],
      roomPosterUrl: null,
    });
  });

  it("gives a chosen poster's address in the site bucket", () => {
    const settings = toHomeSettings({ ...ROW, room_poster_path: 'room-poster/abc.png' }, inBucket);
    expect(settings?.roomPosterUrl).toBe(inBucket('room-poster/abc.png'));
  });

  it('drops a line that would not fit on the note, and keeps the rest', () => {
    const settings = toHomeSettings({ ...ROW, sticky_lines: ['Go to Game Night', 'x'.repeat(29), ' '] }, inBucket);
    expect(settings?.stickyLines).toEqual(['Go to Game Night']);
  });

  it('cannot read a missing row, or one without its switch', () => {
    expect(toHomeSettings(null, inBucket)).toBeNull();
    expect(toHomeSettings({ ...ROW, drawing_on: 'yes' }, inBucket)).toBeNull();
  });
});
