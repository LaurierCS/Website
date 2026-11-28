/** Searching the guest book by name, role or company. */
import type { GuestBookLine } from '../../types/guest';

/** The lines whose guest's name, role or company contains `query`, ignoring case. Every line for an empty query. */
export function findGuests(lines: readonly GuestBookLine[], query: string): readonly GuestBookLine[] {
  const wanted = query.trim().toLocaleLowerCase();
  if (!wanted) return lines;
  return lines.filter(({ guest, company }) =>
    [guest.name, guest.title, company?.name].some((text) => text?.toLocaleLowerCase().includes(wanted)),
  );
}
