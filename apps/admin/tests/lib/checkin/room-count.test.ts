import { roomCount } from '../../../src/lib/checkin/room-count';
import type { Attendee } from '../../../src/types/attendance';

const attendee = (firstName: string, createdAt: string): Attendee => ({
  id: crypto.randomUUID(),
  eventId: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e',
  firstName,
  lastName: 'Rivera',
  email: 'rive1234@mylaurier.ca',
  answers: {},
  source: 'qr',
  addedBy: null,
  createdAt,
});

const NOW = new Date('2026-12-11T00:02:30Z');

describe('roomCount', () => {
  it('counts everyone, those in the last minute, and who came in last whatever the order', () => {
    const early = attendee('Jordan', '2026-12-11T00:01:00Z');
    const latest = attendee('Sam', '2026-12-11T00:02:00Z');
    const recent = attendee('Priya', '2026-12-11T00:01:45Z');
    expect(roomCount([early, latest, recent], NOW)).toEqual({ count: 3, lastMinute: 2, latest });
  });

  it('leaves out someone exactly a minute ago from the last minute', () => {
    expect(roomCount([attendee('Sam', '2026-12-11T00:01:30Z')], NOW).lastMinute).toBe(0);
  });

  it('has no one in it for an empty list', () => {
    expect(roomCount([], NOW)).toEqual({ count: 0, lastMinute: 0, latest: null });
  });
});
