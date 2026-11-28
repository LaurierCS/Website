/**
 * Which guests can be tagged on a photo: only the speakers of its event. Who speaks at which event is set on the
 * guest's page, so a photo never offers every guest there has ever been.
 */
import type { SpeakerLink } from './event-host';
import type { Guest } from './guest';

/** The guests to offer for tagging, or why there are none to offer. */
export type Speakers =
  | { status: 'loading' }
  | { status: 'failed' }
  /** None of the photos has an event, so there's no one to offer yet. */
  | { status: 'no-event' }
  /** The event has no speakers set yet. */
  | { status: 'none-yet' }
  | { status: 'ready'; guests: readonly Guest[] };

/** The speakers to offer for photos at `eventIds`, from every guest and who speaks where. */
export type SpeakersAt = (eventIds: readonly (string | null)[]) => Speakers;

/**
 * The guests speaking at any of `eventIds`, in the order `guests` comes in. Photos with no event add no one, so a
 * selection with no events at all has nobody to offer.
 */
export function speakersAt(
  eventIds: readonly (string | null)[],
  guests: readonly Guest[],
  links: readonly SpeakerLink[],
): Speakers {
  const events = new Set(eventIds.filter((id): id is string => id !== null));
  if (events.size === 0) return { status: 'no-event' };
  const speaking = new Set(links.filter((link) => events.has(link.eventId)).map((link) => link.guestId));
  const found = guests.filter((guest) => speaking.has(guest.id));
  return found.length > 0 ? { status: 'ready', guests: found } : { status: 'none-yet' };
}
