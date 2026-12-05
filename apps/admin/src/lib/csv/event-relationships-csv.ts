/**
 * Event relationships as CSV files: each event's hosts, its related events, its documents' titles and order, and
 * the guests tagged in each photo. The rules come from the schemas in `types/`; this file only reads the cells,
 * turns names into ids and puts the messages in spreadsheet words.
 */
import type { z } from 'zod';
import { type DocumentChange, DocumentChangeSchema, type EventDocument } from '../../types/event-document';
import { type EventHostLink, EventHostLinkSchema, type HostKind } from '../../types/event-host';
import { type EventRelated, EventRelatedSchema } from '../../types/event-related';
import { type PhotoGuestTag, PhotoGuestTagSchema } from '../../types/photo';
import { csvFormat, problemsIn, type RowResult } from './csv-formats';

type NamedPerson = Readonly<{ id: string; name: string }>;

/** How a cell that fails a schema rule is described, by the schema's field name. */
const WORDING = {
  id: 'Enter the ID of an existing document.',
  eventId: 'Enter an event ID.',
  relatedId: 'Enter a related event ID.',
  photoId: 'Enter a photo ID.',
  sortOrder: 'Enter a non-negative whole number for sort_order.',
};

/** A sort_order cell as a number for the schema to check. An empty cell is not 0, so it fails like other text. */
function sortOrderIn(text: string): number {
  return text.trim() === '' ? Number.NaN : Number(text);
}

function checked<Fields>(parsed: z.ZodSafeParseResult<Fields>): RowResult<Fields> {
  if (parsed.success) return { ok: true, fields: parsed.data };
  return { ok: false, problems: problemsIn(parsed.error, WORDING) };
}

/** The id of the one person called `name`, ignoring case and surrounding spaces. */
function findPerson(people: readonly NamedPerson[], name: string, label: string): RowResult<string> {
  if (!name) return { ok: false, problems: [`Enter a ${label} name.`] };
  const matches = people.filter((person) => person.name.trim().toLowerCase() === name.toLowerCase());
  if (matches.length > 1) return { ok: false, problems: [`More than one ${label} is named "${name}". Give them distinct names before importing.`] };
  const person = matches[0];
  return person ? { ok: true, fields: person.id } : { ok: false, problems: [`No ${label} is named "${name}".`] };
}

/** Each event's hosts. A host is written as their type (team or guest) and name, looked up within that type. */
export function eventHostsCsv(team: readonly NamedPerson[], guests: readonly NamedPerson[]) {
  const people: Readonly<Record<HostKind, { list: readonly NamedPerson[]; label: string }>> = {
    team: { list: team, label: 'team member' },
    guest: { list: guests, label: 'guest' },
  };
  return csvFormat({
    fileName: 'lcs-event-hosts',
    columns: ['event_id', 'event_title', 'host_type', 'host_name', 'sort_order'],
    toRow: (host: EventHostLink & { eventTitle: string }) => ({
      event_id: host.eventId,
      event_title: host.eventTitle,
      host_type: host.kind,
      host_name: people[host.kind].list.find(({ id }) => id === host.personId)?.name ?? '',
      sort_order: String(host.sortOrder),
    }),
    fromRow: (cell): RowResult<EventHostLink> => {
      const kind = cell('host_type').trim().toLowerCase();
      if (kind !== 'team' && kind !== 'guest') {
        return { ok: false, problems: ['Enter team or guest for host_type.'] };
      }
      const person = findPerson(people[kind].list, cell('host_name').trim(), people[kind].label);
      if (!person.ok) return person;
      return checked(EventHostLinkSchema.safeParse({
        eventId: cell('event_id').trim(),
        kind,
        personId: person.fields,
        sortOrder: sortOrderIn(cell('sort_order')),
      }));
    },
  });
}

/** Each event's related events, by id; the titles are only there to read. */
export const EVENT_RELATED_CSV = csvFormat({
  fileName: 'lcs-event-related',
  columns: ['event_id', 'event_title', 'related_event_id', 'related_event_title', 'sort_order'],
  toRow: (link: EventRelated & { eventTitle: string; relatedEventTitle: string }) => ({
    event_id: link.eventId,
    event_title: link.eventTitle,
    related_event_id: link.relatedId,
    related_event_title: link.relatedEventTitle,
    sort_order: String(link.sortOrder),
  }),
  fromRow: (cell): RowResult<EventRelated> => checked(EventRelatedSchema.safeParse({
    eventId: cell('event_id').trim(),
    relatedId: cell('related_event_id').trim(),
    sortOrder: sortOrderIn(cell('sort_order')),
  })),
});

/** Existing documents' titles and order. Files and links are changed on the event's page, not here. */
export const EVENT_DOCUMENTS_CSV = csvFormat({
  fileName: 'lcs-event-documents',
  columns: ['id', 'event_id', 'title', 'sort_order'],
  toRow: (document: EventDocument) => ({
    id: document.id,
    event_id: document.eventId,
    title: document.title,
    sort_order: String(document.sortOrder),
  }),
  fromRow: (cell): RowResult<DocumentChange> => checked(DocumentChangeSchema.safeParse({
    id: cell('id').trim(),
    title: cell('title'),
    sortOrder: sortOrderIn(cell('sort_order')),
  })),
});

/** The guests tagged in each photo, by name. */
export function photoGuestsCsv(guests: readonly NamedPerson[]) {
  return csvFormat({
    fileName: 'lcs-photo-guests',
    columns: ['photo_id', 'photo_path', 'guest_name', 'sort_order'],
    toRow: (tag: PhotoGuestTag & { photoPath: string }) => ({
      photo_id: tag.photoId,
      photo_path: tag.photoPath,
      guest_name: guests.find(({ id }) => id === tag.guestId)?.name ?? '',
      sort_order: String(tag.sortOrder),
    }),
    fromRow: (cell): RowResult<PhotoGuestTag> => {
      const guest = findPerson(guests, cell('guest_name').trim(), 'guest');
      if (!guest.ok) return guest;
      return checked(PhotoGuestTagSchema.safeParse({
        photoId: cell('photo_id').trim(),
        guestId: guest.fields,
        sortOrder: sortOrderIn(cell('sort_order')),
      }));
    },
  });
}
