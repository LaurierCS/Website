import { describe, expect, it } from 'vitest';
import { dayMarks } from '../../../src/components/events/day-marks';
import type { ClubEvent } from '../../../src/lib/club-events';

const event = (id: string, date: string): ClubEvent => ({
  id,
  slug: id,
  title: `Title of ${id}`,
  date,
  time: '18:00',
  location: null,
  photoUrl: null,
});

describe('dayMarks', () => {
  const past = event('past', '2026-11-12');
  const first = event('first', '2026-11-26');
  const second = event('second', '2026-11-28');
  const unshown = event('unshown', '2026-12-10');
  const marks = dayMarks([past, first, second, unshown], [first, second], '2026-11-23');

  it("gives ticketed days their ticket's colour and mascot in order: pink and Doug, then yellow and Coco", () => {
    expect(marks.get('2026-11-26')).toEqual({
      kind: 'ticket',
      eventId: 'first',
      title: 'Title of first',
      accent: 'pink',
      mascot: 'doug',
      order: 0,
    });
    expect(marks.get('2026-11-28')).toMatchObject({ kind: 'ticket', accent: 'yellow', mascot: 'coco', order: 1 });
  });

  it('lets a past event be reprinted on a used stub, and a later one in the next colour along', () => {
    expect(marks.get('2026-11-12')).toEqual({ kind: 'reprint', event: past, status: 'past', accent: 'pink' });
    expect(marks.get('2026-12-10')).toEqual({ kind: 'reprint', event: unshown, status: 'upcoming', accent: 'sky' });
  });

  it('marks only ticketed days when there are no tickets to reprint onto', () => {
    expect(dayMarks([past, unshown], [], '2026-11-23').size).toBe(0);
  });

  it('keeps the first ticket when two events share a day', () => {
    const same = event('same-day', '2026-11-26');
    const shared = dayMarks([first, same], [first, same], '2026-11-23');
    expect(shared.get('2026-11-26')).toMatchObject({ eventId: 'first' });
  });
});
