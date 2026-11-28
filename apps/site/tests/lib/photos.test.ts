import { describe, expect, it } from 'vitest';
import { inCreditsOrder, toTeamPhoto } from '../../src/lib/photos';

const inBucket = (path: string) => `event-photos/${path}`;

describe('toTeamPhoto', () => {
  it('reads a photos table row into its address and description', () => {
    expect(toTeamPhoto({ path: 'team/booth.jpg', alt: 'The team at the booth' }, inBucket)).toEqual({
      image: 'event-photos/team/booth.jpg',
      alt: 'The team at the booth',
    });
  });

  it('has an empty description when nobody has written one, and is null without a path', () => {
    expect(toTeamPhoto({ path: 'team/booth.jpg', alt: null }, inBucket)?.alt).toBe('');
    expect(toTeamPhoto({ path: ' ', alt: null }, inBucket)).toBeNull();
  });
});

describe('inCreditsOrder', () => {
  it('puts the photos an exec ordered first, then the rest, oldest first', () => {
    const rows = [
      { path: 'oldest.jpg', team_sort_order: 0 },
      { path: 'newest.jpg', team_sort_order: 0 },
      { path: 'first.jpg', team_sort_order: 1 },
      { path: 'second.jpg', team_sort_order: 2 },
    ];
    expect(inCreditsOrder(rows).map((row) => row.path)).toEqual(['first.jpg', 'second.jpg', 'oldest.jpg', 'newest.jpg']);
  });
});
