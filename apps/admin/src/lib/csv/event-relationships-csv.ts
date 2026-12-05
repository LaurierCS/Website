/** CSV formats for event relationships, including name lookup and validation of rows before import. */
import { z } from 'zod';
import type { EventDocument } from '../../types/event-document';
import { csvFormat, problemsIn, type RowResult } from './csv-formats';

type NamedPerson = Readonly<{ id: string; name: string }>;

const eventId = z.uuid('Enter an event ID.');
const guestId = z.uuid('Enter a guest ID.');
const sortOrder = z.string().trim().regex(/^\d+$/, 'Enter a non-negative whole number for sort_order.')
  .transform(Number)
  .pipe(z.number().int().max(2147483647, 'sort_order must be at most 2147483647.'));

const hostRow = z.object({
  event_id: eventId,
  sort_order: sortOrder,
}).and(z.union([
  z.object({ team_id: z.uuid(), guest_id: z.null() }),
  z.object({ team_id: z.null(), guest_id: guestId }),
]));

const relatedRow = z.object({
  event_id: eventId,
  related_id: z.uuid('Enter a related event ID.'),
  sort_order: sortOrder,
}).refine(({ event_id, related_id }) => event_id !== related_id, 'An event cannot be related to itself.');

const documentRow = z.object({
  id: z.uuid('Enter the ID of an existing document.'),
  title: z.string().trim().min(1, 'Give the document a title.'),
  sort_order: sortOrder,
});

const photoGuestRow = z.object({
  photo_id: z.uuid('Enter a photo ID.'),
  guest_id: guestId,
  sort_order: sortOrder,
});

export type EventHostImportRow = z.output<typeof hostRow>;
export type EventRelatedImportRow = z.output<typeof relatedRow>;
export type EventDocumentImportRow = z.output<typeof documentRow>;
export type PhotoGuestImportRow = z.output<typeof photoGuestRow>;

function checked<Fields>(parsed: z.ZodSafeParseResult<Fields>): RowResult<Fields> {
  return parsed.success ? { ok: true, fields: parsed.data } : { ok: false, problems: problemsIn(parsed.error, {}) };
}

function findPerson(people: readonly NamedPerson[], name: string, label: string): RowResult<string> {
  const matches = people.filter((person) => person.name.trim().toLowerCase() === name.toLowerCase());
  if (matches.length > 1) return { ok: false, problems: [`More than one ${label} is named "${name}". Give them distinct names before importing.`] };
  const person = matches[0];
  if (!person || !name) return { ok: false, problems: [name ? `No ${label} is named "${name}".` : `Enter a ${label} name.`] };
  return { ok: true, fields: person.id };
}

/** Host names are resolved within the selected host type. */
export function eventHostsCsv(team: readonly NamedPerson[], guests: readonly NamedPerson[]) {
  return csvFormat({
    fileName: 'lcs-event-hosts',
    columns: ['event_id', 'event_title', 'host_type', 'host_name', 'sort_order'],
    toRow: (item: EventHostImportRow & { event_title: string }) => ({
      event_id: item.event_id,
      event_title: item.event_title,
      host_type: item.team_id === null ? 'guest' : 'team',
      host_name: item.team_id === null
        ? guests.find(({ id }) => id === item.guest_id)?.name ?? ''
        : team.find(({ id }) => id === item.team_id)?.name ?? '',
      sort_order: String(item.sort_order),
    }),
    fromRow: (cell): RowResult<EventHostImportRow> => {
      const type = cell('host_type').trim().toLowerCase();
      if (type !== 'team' && type !== 'guest') return { ok: false, problems: ['Enter team or guest for host_type.'] };
      const name = cell('host_name').trim();
      const person = type === 'team' ? findPerson(team, name, 'team member') : findPerson(guests, name, 'guest');
      if (!person.ok) return person;
      return checked(hostRow.safeParse({
        event_id: cell('event_id').trim(),
        team_id: type === 'team' ? person.fields : null,
        guest_id: type === 'guest' ? person.fields : null,
        sort_order: cell('sort_order'),
      }));
    },
  });
}

export const EVENT_RELATED_CSV = csvFormat({
  fileName: 'lcs-event-related',
  columns: ['event_id', 'event_title', 'related_event_id', 'related_event_title', 'sort_order'],
  toRow: (item: EventRelatedImportRow & { event_title: string; related_event_title: string }) => ({
    event_id: item.event_id,
    event_title: item.event_title,
    related_event_id: item.related_id,
    related_event_title: item.related_event_title,
    sort_order: String(item.sort_order),
  }),
  fromRow: (cell) => checked(relatedRow.safeParse({
    event_id: cell('event_id').trim(),
    related_id: cell('related_event_id').trim(),
    sort_order: cell('sort_order'),
  })),
});

export const EVENT_DOCUMENTS_CSV = csvFormat({
  fileName: 'lcs-event-documents',
  columns: ['id', 'event_id', 'title', 'sort_order'],
  toRow: (item: EventDocument) => ({
    id: item.id,
    event_id: item.eventId,
    title: item.title,
    sort_order: String(item.sortOrder),
  }),
  fromRow: (cell) => checked(documentRow.safeParse({
    id: cell('id').trim(),
    title: cell('title'),
    sort_order: cell('sort_order'),
  })),
});

export function photoGuestsCsv(guests: readonly NamedPerson[]) {
  return csvFormat({
    fileName: 'lcs-photo-guests',
    columns: ['photo_id', 'photo_path', 'guest_name', 'sort_order'],
    toRow: (item: PhotoGuestImportRow & { photo_path: string }) => ({
      photo_id: item.photo_id,
      photo_path: item.photo_path,
      guest_name: guests.find(({ id }) => id === item.guest_id)?.name ?? '',
      sort_order: String(item.sort_order),
    }),
    fromRow: (cell): RowResult<PhotoGuestImportRow> => {
      const guest = findPerson(guests, cell('guest_name').trim(), 'guest');
      if (!guest.ok) return guest;
      return checked(photoGuestRow.safeParse({
        photo_id: cell('photo_id').trim(),
        guest_id: guest.fields,
        sort_order: cell('sort_order'),
      }));
    },
  });
}
