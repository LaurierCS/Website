/**
 * How events read in a CSV import: an event's name, every field in its details, and its lines on the print
 * order. The ticket itself is `ImportTicket`.
 */
import { eventTimeLabel } from '../../lib/form/event-form';
import { shortEventDay } from '../../lib/time/dates';
import { CATEGORY_NAMES, HIGHLIGHT_NAMES } from '../../lib/ui/event-labels';
import { type Event, type EventFields, placeLabel } from '../../types/event';
import type { FieldChange } from '../ui/FieldChanges';
import type { ImportEntry, ImportView, OrderItem } from '../ui/import-view';

type EventEntry = ImportEntry<Event, EventFields>;

/** The event as it will be once imported. */
export function importedEvent(entry: EventEntry): EventFields {
  return entry.kind === 'new' ? entry.item.fields : entry.item.after;
}

// What each column is called on the print order, in the words the event form uses.
const ORDER_LABELS: Readonly<Record<string, string>> = {
  slug: 'link name',
  start_time: 'starts',
  end_time: 'ends',
  format: 'in person or online',
  building_code: 'building',
  meeting_url: 'meeting link',
  stream_url: 'stream link',
  dress_code: 'dress code',
  primary_colour: 'main colour',
  secondary_colour: 'second colour',
};

// Columns too long for a receipt line; the event's details show what changed in them.
const LONG_COLUMNS: ReadonlySet<string> = new Set(['description', 'meeting_url', 'stream_url']);

/** "→ BA201"; an emptied value reads "→ none". */
function becomes(value: string): string {
  return `→ ${value || 'none'}`;
}

function changeLines(entry: Extract<EventEntry, { kind: 'updated' }>): readonly OrderItem[] {
  return entry.item.cells.map(({ column, after }) => ({
    label: ORDER_LABELS[column] ?? column,
    value: LONG_COLUMNS.has(column) ? (after ? 'edited' : 'removed') : becomes(column === 'date' ? shortEventDay(after) : after),
  }));
}

/** "Food, Drinks", or "None". */
function highlightsOf(event: Pick<EventFields, 'highlights'>): string {
  return event.highlights.map((highlight) => HIGHLIGHT_NAMES[highlight]).join(', ') || 'None';
}

/** "#ff9770 and #ffd670", or "LCS yellow and pink" when the event uses the default. */
function coloursOf(event: Pick<EventFields, 'primaryColour' | 'secondaryColour'>): string {
  if (!event.primaryColour && !event.secondaryColour) return 'LCS yellow and pink';
  return [event.primaryColour ?? 'LCS yellow', event.secondaryColour ?? 'LCS pink'].join(' and ');
}

/** A field as the details show it. `before` is left out for a new event, which has nothing to compare. */
function field(label: string, before: string | undefined, after: string): FieldChange {
  return { label, before: before ?? null, after };
}

export const EVENT_IMPORT = {
  noun: { one: 'event', many: 'events' },
  piece: 'ticket',
  arrangement: 'rows',
  nameOf: (entry) => importedEvent(entry).title,
  fields: (entry) => {
    const was = entry.kind === 'updated' ? entry.item.before : undefined;
    const will = importedEvent(entry);
    return {
      short: [
        field('Title', was?.title, will.title),
        field('Date', was && shortEventDay(was.date), shortEventDay(will.date)),
        field('Time', was && (eventTimeLabel(was) ?? 'None'), eventTimeLabel(will) ?? 'None'),
        field('Category', was && CATEGORY_NAMES[was.category], CATEGORY_NAMES[will.category]),
        field('Where', was && (placeLabel(was) ?? 'None'), placeLabel(will) ?? 'None'),
        field('Meeting link', was && (was.meetingUrl ?? 'None'), will.meetingUrl ?? 'None'),
        field('Stream link', was && (was.streamUrl ?? 'None'), will.streamUrl ?? 'None'),
        field('Highlights', was && highlightsOf(was), highlightsOf(will)),
        field('Dress code', was && (was.dressCode ?? 'None'), will.dressCode ?? 'None'),
        field('Colours', was && coloursOf(was), coloursOf(will)),
        field('Link name', was?.slug, will.slug ?? 'Made from the title'),
      ],
      // Only an event with a description, before or after, has one to show.
      long:
        was?.description || will.description
          ? field('Description', was && (was.description ?? ''), will.description ?? '')
          : undefined,
    };
  },
  orderItems: (entry) => {
    if (entry.kind === 'updated') return changeLines(entry);
    const event = entry.item.fields;
    return [
      {
        label: [CATEGORY_NAMES[event.category], shortEventDay(event.date), eventTimeLabel(event), placeLabel(event)]
          .filter(Boolean)
          .join(' · '),
        value: '',
      },
    ];
  },
} satisfies Omit<ImportView<Event, EventFields>, 'front'>;
