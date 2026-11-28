/**
 * How the guest book words a guest's talks, events and photos, in one place so the list and the delete warning
 * agree.
 */
import { shortEventDayWithYear } from '../../lib/time/dates';


function count(amount: number, one: string, many: string): string {
  return `${amount} ${amount === 1 ? one : many}`;
}

/** When a guest last spoke, e.g. "Spoke Nov 19, 2026", or that they're on no event yet. */
export function spokeLine(lastSpoke: string | null): string {
  return lastSpoke === null ? 'No event yet' : `Spoke ${shortEventDayWithYear(lastSpoke)}`;
}

/** "1 event · 2 photos". */
export function usesLine(events: number, photos: number): string {
  return `${count(events, 'event', 'events')} · ${count(photos, 'photo', 'photos')}`;
}

/** What deleting a guest takes them off, e.g. "They come off 1 event and 2 photos.", or nothing when there's none. */
export function deleteDetail(events: number, photos: number): string | undefined {
  const parts = [
    ...(events > 0 ? [count(events, 'event', 'events')] : []),
    ...(photos > 0 ? [count(photos, 'photo', 'photos')] : []),
  ];
  return parts.length > 0 ? `They come off ${parts.join(' and ')}.` : undefined;
}
