/**
 * What the coming-up calendar shows on each day: a coming-up event that has a ticket in the pile (in its ticket's
 * colour), or another event, past or later, whose ticket the booth can reprint on top of the pile. Other days are
 * plain.
 */
import type { ClubEvent } from '../../lib/club-events';
import type { IsoDate } from '../../lib/dates';
import {
  TICKET_ACCENTS,
  TICKET_MASCOTS,
  type TicketAccent,
  type TicketMascot,
} from './event-accents';

/**
 * A coming-up event with a ticket in the pile (its colour, its mascot sticker and its place in the list), or an
 * event the booth reprints when its day is clicked: one that has passed, on a grey used stub, or one coming up
 * later than the pile reaches, in the next colour along.
 */
export type DayMark =
  | Readonly<{
      kind: 'ticket';
      eventId: string;
      title: string;
      accent: TicketAccent;
      mascot: TicketMascot;
      order: number;
    }>
  | Readonly<{ kind: 'reprint'; event: ClubEvent; status: 'past' | 'upcoming'; accent: TicketAccent }>;

/**
 * The marks by date. Ticketed events take the accents and mascots in order; a day with two events keeps the
 * first one's mark. Every other event can be reprinted, but only while there is a pile to print onto: with no
 * tickets the booth isn't there, so the other days stay plain.
 */
export function dayMarks(
  events: readonly ClubEvent[],
  ticketed: readonly ClubEvent[],
  today: IsoDate,
): ReadonlyMap<IsoDate, DayMark> {
  const marks = new Map<IsoDate, DayMark>();
  ticketed.forEach((event, order) => {
    if (marks.has(event.date)) return;
    const accent = TICKET_ACCENTS[order % TICKET_ACCENTS.length];
    const mascot = TICKET_MASCOTS[order % TICKET_MASCOTS.length];
    marks.set(event.date, { kind: 'ticket', eventId: event.id, title: event.title, accent, mascot, order });
  });
  if (ticketed.length === 0) return marks;

  // Later events carry on the pile's colours in date order, so a reprinted one looks like the next ticket along.
  let later = ticketed.length;
  for (const event of events.toSorted((a, b) => a.date.localeCompare(b.date))) {
    if (marks.has(event.date)) continue;
    const status = event.date < today ? 'past' : 'upcoming';
    const accent = TICKET_ACCENTS[(status === 'past' ? 0 : later++) % TICKET_ACCENTS.length];
    marks.set(event.date, { kind: 'reprint', event, status, accent });
  }
  return marks;
}
