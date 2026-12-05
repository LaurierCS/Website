/** Tests CSV round trips and validation for event relationships. */
import { csvFile, type CsvFormat } from '../../../src/lib/csv/csv-formats';
import { readCsv } from '../../../src/lib/csv/csv';
import {
  EVENT_DOCUMENTS_CSV,
  eventHostsCsv,
  EVENT_RELATED_CSV,
  photoGuestsCsv,
} from '../../../src/lib/csv/event-relationships-csv';
import type { EventDocument } from '../../../src/types/event-document';
import type { EventHostLink } from '../../../src/types/event-host';

const EVENT = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';
const TEAM = { id: '00000000-0000-4000-8000-000000000003', name: 'Alex Lee' };
const GUEST = { id: '00000000-0000-4000-8000-000000000004', name: 'Alex Lee' };
const HOSTS = eventHostsCsv([TEAM], [GUEST]);
const PHOTO_GUESTS = photoGuestsCsv([GUEST]);

function roundTrip<Column extends string, Item, Fields>(format: CsvFormat<Column, Item, Fields>, item: Item) {
  const file = readCsv(csvFile(format, [item], '2026-12-02').text);
  if (file.status !== 'read') throw new Error('Expected a readable CSV');
  expect(file.header).toEqual(format.columns);
  expect(file.rows).toHaveLength(1);
  return format.fromRow((column) => file.rows[0]!.cells[format.columns.indexOf(column)] ?? '', item);
}

it('round-trips both host types, even when a team member and a guest have the same name', () => {
  const team: EventHostLink = { eventId: EVENT, kind: 'team', personId: TEAM.id, sortOrder: 0 };
  const guest: EventHostLink = { eventId: EVENT, kind: 'guest', personId: GUEST.id, sortOrder: 1 };
  expect(roundTrip(HOSTS, { ...team, eventTitle: 'A talk, part 1' })).toEqual({ ok: true, fields: team });
  expect(roundTrip(HOSTS, { ...guest, eventTitle: 'A talk, part 1' })).toEqual({ ok: true, fields: guest });
});

it('round-trips related events, document metadata and photo guests', () => {
  const related = { eventId: EVENT, relatedId: OTHER, sortOrder: 2 };
  expect(roundTrip(EVENT_RELATED_CSV, { ...related, eventTitle: 'Talk', relatedEventTitle: 'Workshop' }))
    .toEqual({ ok: true, fields: related });

  const document: EventDocument = {
    id: OTHER, eventId: EVENT, title: 'Slides', sortOrder: 2, kind: 'slides',
    source: { type: 'link', url: 'https://example.com/slides' },
  };
  expect(roundTrip(EVENT_DOCUMENTS_CSV, document))
    .toEqual({ ok: true, fields: { id: OTHER, title: 'Slides', sortOrder: 2 } });

  const tag = { photoId: OTHER, guestId: GUEST.id, sortOrder: 3 };
  expect(roundTrip(PHOTO_GUESTS, { ...tag, photoPath: 'event/group.jpg' })).toEqual({ ok: true, fields: tag });
});

it('normalizes names and reports missing or ambiguous names within the selected type', () => {
  const host = { event_id: EVENT, event_title: 'Other title', host_type: ' TEAM ', host_name: ' alex LEE ', sort_order: '0' };
  expect(HOSTS.fromRow((column) => host[column], null))
    .toMatchObject({ ok: true, fields: { kind: 'team', personId: TEAM.id } });
  expect(eventHostsCsv([], [GUEST]).fromRow((column) => host[column], null))
    .toEqual({ ok: false, problems: ['No team member is named "alex LEE".'] });

  const photo = { photo_id: OTHER, photo_path: 'group.jpg', guest_name: 'Alex Lee', sort_order: '0' };
  const ambiguous = photoGuestsCsv([GUEST, { id: TEAM.id, name: 'ALEX LEE' }]);
  expect(ambiguous.fromRow((column) => photo[column], null))
    .toEqual({ ok: false, problems: ['More than one guest is named "Alex Lee". Give them distinct names before importing.'] });
});

it('rejects a self-link, bad sort orders and documents without an ID', () => {
  const related = { event_id: EVENT, event_title: '', related_event_id: EVENT, related_event_title: '', sort_order: '0' };
  expect(EVENT_RELATED_CSV.fromRow((column) => related[column], null))
    .toEqual({ ok: false, problems: ['An event cannot be related to itself.'] });

  const document = { id: '', event_id: EVENT, title: 'Slides', sort_order: '1.5' };
  expect(EVENT_DOCUMENTS_CSV.fromRow((column) => document[column], null)).toEqual({
    ok: false,
    problems: ['Enter the ID of an existing document.', 'Enter a non-negative whole number for sort_order.'],
  });
});

it.each(['', 'two', '-1'])('rejects the sort_order %j', (sortOrder) => {
  const related = {
    event_id: EVENT, event_title: '', related_event_id: OTHER, related_event_title: '', sort_order: sortOrder,
  };
  expect(EVENT_RELATED_CSV.fromRow((column) => related[column], null))
    .toEqual({ ok: false, problems: ['Enter a non-negative whole number for sort_order.'] });
});
