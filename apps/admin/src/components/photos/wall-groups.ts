/**
 * The groups each view of the photo wall shows, each with its photos in order and the order dragging changes:
 * an event's gallery, the team credits, or a speaker's photos. The photos stay in one library; a group is only a
 * way of looking at them.
 */
import { formatEventDay } from '../../lib/time/dates';
import type { Event } from '../../types/event';
import type { Guest } from '../../types/guest';
import { groupByEvent, inOrder, type Photo, type PhotoOrder } from '../../types/photo';
import type { PhotoView } from './photo-views';

export type WallGroup = Readonly<{
  key: string;
  title: string;
  /** A line under the title, like the event's date; null when there's nothing to add. */
  detail: string | null;
  photos: readonly Photo[];
  /** The order Arrange changes; null for photos that aren't in one, like those with no event yet. */
  order: PhotoOrder | null;
}>;

/** The groups for `view`. Groups with no photos are left out. */
export function wallGroups(
  view: PhotoView,
  photos: readonly Photo[],
  events: readonly Event[],
  guests: readonly Guest[],
): readonly WallGroup[] {
  switch (view) {
    case 'events':
      return byEvent(photos, events);
    case 'team':
      return inTheCredits(photos);
    case 'speakers':
      return bySpeaker(photos, guests);
  }
}

function byEvent(photos: readonly Photo[], events: readonly Event[]): readonly WallGroup[] {
  const byId = new Map(events.map((event) => [event.id, event]));
  return groupByEvent(photos, events.map((event) => event.id)).map(({ eventId, photos: group }) => {
    if (eventId === null) return { key: 'no-event', title: 'No event yet', detail: null, photos: group, order: null };
    const event = byId.get(eventId);
    return {
      key: eventId,
      title: event?.title ?? 'An event that couldn’t be read',
      detail: event ? formatEventDay(event.date) : null,
      photos: group,
      order: { kind: 'event', eventId },
    };
  });
}

function inTheCredits(photos: readonly Photo[]): readonly WallGroup[] {
  const team = photos.filter((photo) => photo.isTeamPhoto);
  if (team.length === 0) return [];
  const order: PhotoOrder = { kind: 'team' };
  return [
    {
      key: 'team',
      title: 'Beside the credits',
      detail: 'In the order the site shows them',
      photos: inOrder(team, order),
      order,
    },
  ];
}

function bySpeaker(photos: readonly Photo[], guests: readonly Guest[]): readonly WallGroup[] {
  return guests.flatMap((guest) => {
    const theirs = photos.filter((photo) => guest.id in photo.guestOrder);
    if (theirs.length === 0) return [];
    const order: PhotoOrder = { kind: 'guest', guestId: guest.id };
    return [
      {
        key: guest.id,
        title: guest.name,
        detail: 'Their first photo is the one on the Meet the Professionals spotlight',
        photos: inOrder(theirs, order),
        order,
      },
    ];
  });
}
