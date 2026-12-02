/**
 * Events as a CSV file: every field the event form has except the poster, which is a file. A row is checked by the
 * event form's own rules, plus what a spreadsheet adds: a category or highlight written as its name, a time written
 * like 7:30PM or 19:30, and a building code that has to be one the admin knows.
 */
import type { Building } from '../../types/building';
import { EVENT_CATEGORIES, EVENT_FORMATS, EVENT_HIGHLIGHTS, type Event, type EventFields, type EventFormat } from '../../types/event';
import { EMPTY_EVENT_FORM, EventFormSchema, toEventFields } from '../form/event-form';
import { dbTimeToPicker, dbTimeToStored, minutesBetween, toPickerTime } from '../time/dates';
import { CATEGORY_NAMES, HIGHLIGHT_NAMES } from '../ui/event-labels';
import { choiceIn, csvFormat, problemsIn, type RowResult } from './csv-formats';

const FORMAT_NAMES: Readonly<Record<EventFormat, string>> = { in_person: 'In person', online: 'Online' };

/** How highlights share one cell: "food, drinks". */
const LIST_SEPARATOR = ', ';

// Words that fit a spreadsheet better than the form's, which sit next to a picker.
const WORDING = {
  date: 'Write the date as year-month-day, like 2026-11-20.',
  slug: 'Write the slug in lowercase letters, numbers and single dashes, like spooktacular-2026, or leave it empty.',
  buildingCode: 'Write the building_code of the building the room is in.',
  primaryColour: 'Write primary_colour like #ff9770, or leave it empty.',
  secondaryColour: 'Write secondary_colour like #ff9770, or leave it empty.',
  meetingUrl: 'Write meeting_url as the whole link, starting with https://, or leave it empty.',
  streamUrl: 'Write stream_url as the whole link, starting with https://, or leave it empty.',
};

/** A cell's time, written like 7:30PM, 7:30 pm or 19:30, as a time picker's `19:30`. Null when it isn't a time. */
function pickerTimeFrom(text: string): string | null {
  const written = text.trim();
  return toPickerTime(written) ?? (/^\d{1,2}:\d{2}$/.test(written) ? dbTimeToPicker(written) : null);
}

/** Writing events to a file. Reading one back also checks building codes, so that needs the buildings (`eventsCsv`). */
export const EVENTS_EXPORT = {
  fileName: 'lcs-events',
  columns: [
    'id',
    'title',
    'slug',
    'date',
    'start_time',
    'end_time',
    'category',
    'format',
    'building_code',
    'room',
    'meeting_url',
    'stream_url',
    'highlights',
    'dress_code',
    'primary_colour',
    'secondary_colour',
    'description',
  ],
  toRow: (event: Event) => ({
    id: event.id,
    title: event.title,
    slug: event.slug,
    date: event.date,
    start_time: event.startTime ? dbTimeToStored(event.startTime) : '',
    end_time: event.endTime ? dbTimeToStored(event.endTime) : '',
    category: event.category,
    format: event.format,
    building_code: event.buildingCode ?? '',
    room: event.room ?? '',
    meeting_url: event.meetingUrl ?? '',
    stream_url: event.streamUrl ?? '',
    highlights: event.highlights.join(LIST_SEPARATOR),
    dress_code: event.dressCode ?? '',
    primary_colour: event.primaryColour ?? '',
    secondary_colour: event.secondaryColour ?? '',
    description: event.description ?? '',
  }),
} as const;

/** The events format. `buildings` are the ones a row's building code may name. */
export function eventsCsv(buildings: readonly Building[]) {
  const codes = buildings.map((building) => building.code);
  return csvFormat({
    ...EVENTS_EXPORT,
    fromRow: (cell, saved): RowResult<EventFields> => {
      const problems: string[] = [];

      const category = choiceIn(cell('category'), EVENT_CATEGORIES, CATEGORY_NAMES);
      if (category === null) problems.push(`Write category as one of: ${EVENT_CATEGORIES.join(', ')}.`);

      // An empty format is in person, the same as a new event on the form.
      const format = cell('format').trim() === '' ? 'in_person' : choiceIn(cell('format'), EVENT_FORMATS, FORMAT_NAMES);
      if (format === null) problems.push('Write format as in_person or online.');

      const buildingText = cell('building_code').trim();
      const buildingCode = codes.find((code) => code.toLowerCase() === buildingText.toLowerCase()) ?? null;
      if (buildingText !== '' && buildingCode === null) {
        problems.push(`There's no building with the code ${buildingText}. Use one of: ${codes.join(', ')}.`);
      }

      const highlightTexts = cell('highlights').split(',').filter((text) => text.trim() !== '');
      const highlights = highlightTexts.flatMap((text) => choiceIn(text, EVENT_HIGHLIGHTS, HIGHLIGHT_NAMES) ?? []);
      if (highlights.length < highlightTexts.length) {
        problems.push(`Write highlights as any of: ${EVENT_HIGHLIGHTS.join(', ')}, with commas between them.`);
      }

      const start = cell('start_time').trim() === '' ? '' : pickerTimeFrom(cell('start_time'));
      const end = cell('end_time').trim() === '' ? '' : pickerTimeFrom(cell('end_time'));
      if (start === null) problems.push('Write start_time like 7:30PM, or leave it empty.');
      if (end === null) problems.push('Write end_time like 9:00PM, or leave it empty.');
      // The form keeps an end as the event's length, so the end is checked against the start here.
      const minutes = start && end ? minutesBetween(start, end) : null;
      if (start === '' && end) problems.push('Write a start_time too, or leave end_time empty.');
      if (start && end && minutes === null) problems.push('The end_time must be after the start_time.');

      const parsed = EventFormSchema.safeParse({
        ...EMPTY_EVENT_FORM,
        title: cell('title'),
        slug: cell('slug').trim(),
        date: cell('date').trim(),
        category: category ?? EMPTY_EVENT_FORM.category,
        time: start ?? '',
        length: minutes === null ? '' : String(minutes),
        format: format ?? EMPTY_EVENT_FORM.format,
        // An unknown code is already a problem above, so it isn't reported again as a room with no building.
        buildingCode: buildingCode ?? buildingText,
        room: cell('room'),
        meetingUrl: cell('meeting_url'),
        streamUrl: cell('stream_url'),
        highlights: [...new Set(highlights)],
        dressCode: cell('dress_code'),
        primaryColour: cell('primary_colour').trim(),
        secondaryColour: cell('secondary_colour').trim(),
        description: cell('description'),
      });
      if (!parsed.success) problems.push(...problemsIn(parsed.error, WORDING));
      if (!parsed.success || problems.length > 0) return { ok: false, problems };

      const fields = toEventFields(parsed.data);
      // An emptied slug keeps the saved one, as on the form; a new event without one gets it from its title.
      return { ok: true, fields: saved && fields.slug === undefined ? { ...fields, slug: saved.slug } : fields };
    },
  });
}
