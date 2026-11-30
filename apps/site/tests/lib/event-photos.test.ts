import { describe, expect, it } from 'vitest';
import { chosenPhotos, toEventGallery } from '../../src/lib/event-photos';
import { photoRow } from '../fixtures/event-page';

const photoUrl = (path: string) => `https://cdn.test/photos/${path}`;

describe('chosenPhotos', () => {
  it('keeps only the photos chosen for the page, in their order, described', () => {
    const rows = [photoRow('b.jpg', 1, { alt: 'The panel' }), photoRow('hidden.jpg', 0, { on_event_page: false }), photoRow('a.jpg', 2)];

    expect(chosenPhotos(rows, 'Game Night', photoUrl)).toEqual([
      { url: 'https://cdn.test/photos/b.jpg', alt: 'The panel', width: 1600, height: 1200 },
      { url: 'https://cdn.test/photos/a.jpg', alt: 'A photo from Game Night', width: 1600, height: 1200 },
    ]);
  });
});

describe('toEventGallery', () => {
  it('reads the event and every chosen photo', () => {
    const row = { slug: 'game-night-2026', title: 'Game Night', date: '2026-11-28', photos: [photoRow('a.jpg', 0)] };

    expect(toEventGallery(row, photoUrl)).toMatchObject({ slug: 'game-night-2026', title: 'Game Night', photos: [{ url: 'https://cdn.test/photos/a.jpg' }] });
  });

  it('is null for a row it cannot read', () => {
    expect(toEventGallery({ slug: 'x', title: '', date: 'soon', photos: [] }, photoUrl)).toBeNull();
  });
});
