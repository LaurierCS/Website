/**
 * What the counter on the Check-in tab says about an event's list: how many are in, how many came in the last
 * minute (so the door can see a rush), and who came in last.
 */
import type { Attendee } from '../../types/attendance';

const RECENT_MS = 60_000;

export type RoomCount = Readonly<{ count: number; lastMinute: number; latest: Attendee | null }>;

export function roomCount(attendees: readonly Attendee[], now: Date): RoomCount {
  const since = now.getTime() - RECENT_MS;
  let latest: Attendee | null = null;
  let lastMinute = 0;
  for (const attendee of attendees) {
    const at = Date.parse(attendee.createdAt);
    if (at > since) lastMinute += 1;
    if (latest === null || at > Date.parse(latest.createdAt)) latest = attendee;
  }
  return { count: attendees.length, lastMinute, latest };
}
