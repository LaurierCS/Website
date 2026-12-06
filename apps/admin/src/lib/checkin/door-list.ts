/**
 * Ordering and reading the door list: which column it is sorted by, who just came in, and the Laurier username a
 * phone row shows in place of the whole email.
 */
import type { Attendee } from '../../types/attendance';

/** The columns the door list can be sorted by. */
export const SORT_COLUMNS = ['firstName', 'lastName', 'email', 'createdAt', 'source'] as const;
export type SortColumn = (typeof SORT_COLUMNS)[number];

export type DoorListSort = Readonly<{ column: SortColumn; direction: 'ascending' | 'descending' }>;

/** Newest first, so the door sees who just came in at the top. */
export const NEWEST_FIRST: DoorListSort = { column: 'createdAt', direction: 'descending' };

/**
 * The sort after a column's header is pressed: the same column flips direction, a new one starts A to Z (or, for
 * the time, newest first).
 */
export function nextSort(current: DoorListSort, column: SortColumn): DoorListSort {
  if (current.column === column) {
    return { column, direction: current.direction === 'ascending' ? 'descending' : 'ascending' };
  }
  return column === 'createdAt' ? NEWEST_FIRST : { column, direction: 'ascending' };
}

const byText = new Intl.Collator('en-CA', { sensitivity: 'base', numeric: true });

/** The list in the given order. Ties keep the newest first, so the order never jumps when the list updates. */
export function sortAttendees(attendees: readonly Attendee[], { column, direction }: DoorListSort): Attendee[] {
  const sign = direction === 'ascending' ? 1 : -1;
  const newestFirst = (a: Attendee, b: Attendee) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
  return [...attendees].sort((a, b) => {
    const order = column === 'createdAt' ? -newestFirst(a, b) : byText.compare(a[column], b[column]);
    return order * sign || newestFirst(a, b);
  });
}

// How long someone counts as "just now", so the door can spot the person who just scanned.
const JUST_NOW_MS = 60_000;

export function isJustIn(attendee: Attendee, now: Date): boolean {
  return now.getTime() - Date.parse(attendee.createdAt) < JUST_NOW_MS;
}

/** The part of an email before the @, e.g. `rive1234`: on a phone the domain is the same for nearly everyone. */
export function usernameOf(email: string): string {
  return email.slice(0, email.lastIndexOf('@'));
}
