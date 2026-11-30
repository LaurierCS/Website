/**
 * The event form's values and how they turn into what is saved. The rules (a title, a real date) come from
 * `EventSchema`, so the form and the rest of the admin can't disagree about them. Fields the form doesn't show
 * take their defaults for a new event: social, no link name (the database picks one from the title and year),
 * no highlights, the category's colours. Editing an event saves only the fields that changed.
 */
import { z } from 'zod';
import {
  EVENT_CATEGORIES,
  EVENT_FORMATS,
  type Event,
  type EventFields,
  EventSchema,
  type EventStatus,
  placeLabel,
  type TicketFace,
} from '../../types/event';
import {
  dbTimeToPicker,
  dbTimeToStored,
  endTimeFor,
  formatEventWhen,
  formatLength,
  minutesBetween,
  pickerTimeToDbTime,
  toPickerTime,
} from '../time/dates';

/** How long an event can be picked to run, in minutes, for the Length dropdown. */
export const EVENT_LENGTHS = [30, 60, 90, 120, 150, 180, 240, 300, 360] as const;

export const EventFormSchema = z
  .object({
    title: EventSchema.shape.title,
    date: EventSchema.shape.date,
    /** `HH:MM` from the time picker, or empty for no start time. */
    time: z.string(),
    /** How long it runs, in minutes as text (e.g. `"90"`), or empty for no end time. */
    length: z.string().regex(/^(\d+)?$/),
    format: z.enum(EVENT_FORMATS),
    // A field greyed out (disabled) can reach the form as missing; it reads as empty, like a field left blank.
    /** A building code, or empty for none picked yet. */
    buildingCode: z.string().catch(''),
    room: z.string().catch(''),
    meetingUrl: z.string().catch(''),
    /** The old free-text place, kept for events that don't have a building yet and for CSV files. */
    location: z.string(),
    description: z.string(),
  })
  .superRefine((values, context) => {
    if (values.length !== '' && values.time === '') {
      context.addIssue({ code: 'custom', path: ['length'], message: 'Pick a start time first.' });
    } else if (values.length !== '' && endTimeFor(values.time, Number(values.length)) === null) {
      context.addIssue({ code: 'custom', path: ['length'], message: 'That runs past midnight. Pick a shorter length.' });
    }
    const meetingUrl = values.meetingUrl.trim();
    if (values.format === 'online' && meetingUrl !== '' && !/^https:\/\/\S+$/.test(meetingUrl)) {
      context.addIssue({ code: 'custom', path: ['meetingUrl'], message: 'Paste the whole link, starting with https://.' });
    }
    if (values.format === 'in_person' && values.room.trim() !== '' && values.buildingCode === '') {
      context.addIssue({ code: 'custom', path: ['buildingCode'], message: 'Pick the building the room is in.' });
    }
  });
export type EventFormValues = z.input<typeof EventFormSchema>;

/** Which fields the exec changed, as React Hook Form reports them. */
export type ChangedFields = Partial<Readonly<Record<keyof EventFormValues, boolean | undefined>>>;

/** The form fields that together say where the event is. */
const PLACE_FIELDS = ['format', 'buildingCode', 'room', 'meetingUrl', 'location'] as const;

/** An empty form for a new event. */
export const EMPTY_EVENT_FORM: EventFormValues = {
  title: '',
  date: '',
  time: '',
  length: '',
  format: 'in_person',
  buildingCode: '',
  room: '',
  meetingUrl: '',
  location: '',
  description: '',
};

/** The form filled in from a saved event. A time the picker can't show is left empty here. */
export function formValuesFor(event: Event): EventFormValues {
  const minutes = event.startTime && event.endTime ? minutesBetween(event.startTime, event.endTime) : null;
  return {
    title: event.title,
    date: event.date,
    time: event.startTime ? (dbTimeToPicker(event.startTime) ?? '') : '',
    length: minutes === null ? '' : String(minutes),
    format: event.format,
    buildingCode: event.buildingCode ?? '',
    room: event.room ?? '',
    meetingUrl: event.meetingUrl ?? '',
    location: event.location ?? '',
    description: event.description ?? '',
  };
}

/**
 * The Length dropdown's choices: no end time, then each usual length. A saved length that isn't one of them
 * (say, 1 h 45 min) is offered too, by its end time, so opening and saving an event never changes when it ends.
 */
export function lengthOptions(values: Pick<EventFormValues, 'time' | 'length'>): readonly Readonly<{ value: string; label: string }>[] {
  const usual = EVENT_LENGTHS.map((minutes) => ({ value: String(minutes), label: formatLength(minutes) }));
  const saved = values.length === '' ? null : Number(values.length);
  const savedIsUsual = EVENT_LENGTHS.some((minutes) => minutes === saved);
  const savedEnd = saved !== null && !savedIsUsual && values.time ? endTimeFor(values.time, saved) : null;
  const extra = savedEnd ? [{ value: String(saved), label: `Until ${dbTimeToStored(savedEnd)} (as saved)` }] : [];
  return [{ value: '', label: 'No end time' }, ...extra, ...usual];
}

/** The event's saved start time when the picker can't show it, so the form can show it as written. */
export function unreadableTime(event: Event): string | null {
  if (!event.startTime) return null;
  return dbTimeToPicker(event.startTime) === null ? dbTimeToStored(event.startTime) : null;
}

/**
 * The form's values as they are saved: empty text as no value; category defaults until the form grows one. An
 * online event has no building or room, an in-person one no meeting link, and once a building is picked (or the
 * event goes online) the old free-text location is cleared so it can't go stale.
 */
export function toEventFields(values: EventFormValues, category: Event['category'] = 'social'): EventFields {
  const online = values.format === 'online';
  const buildingCode = online ? null : values.buildingCode || null;
  return {
    title: values.title.trim(),
    date: values.date,
    category,
    startTime: values.time ? pickerTimeToDbTime(values.time) : null,
    endTime: values.time && values.length ? endTimeFor(values.time, Number(values.length)) : null,
    format: values.format,
    buildingCode,
    room: buildingCode === null ? null : values.room.trim() || null,
    location: online || buildingCode !== null ? null : values.location.trim() || null,
    meetingUrl: online ? values.meetingUrl.trim() || null : null,
    description: values.description.trim() || null,
    streamUrl: null,
    highlights: [],
    dressCode: null,
    primaryColour: null,
    secondaryColour: null,
  };
}

/** Every field of a saved event, so a change that touches only some of them can start from the rest. */
export function eventFieldsOf(event: Event): EventFields {
  return {
    title: event.title,
    date: event.date,
    category: event.category,
    slug: event.slug,
    startTime: event.startTime,
    endTime: event.endTime,
    format: event.format,
    buildingCode: event.buildingCode,
    room: event.room,
    location: event.location,
    meetingUrl: event.meetingUrl,
    description: event.description,
    streamUrl: event.streamUrl,
    highlights: event.highlights,
    dressCode: event.dressCode,
    primaryColour: event.primaryColour,
    secondaryColour: event.secondaryColour,
  };
}

/**
 * The ticket for the form as it stands, so it can be seen before it is saved. `savedTime` is a saved time the
 * picker can't show (`unreadableTime`), kept while the time is left empty. `today` is `YYYY-MM-DD` in the club's zone.
 */
export function ticketPreview(
  values: EventFormValues,
  savedTime: string | null,
  pictureUrl: string | null,
  today: string,
): Readonly<{ face: TicketFace; status: EventStatus }> {
  const fields = toEventFields(values);
  const date = EventSchema.shape.date.safeParse(values.date).success ? values.date : null;
  return {
    face: {
      title: fields.title || 'Untitled event',
      date,
      time: formatEventWhen(fields.startTime, fields.endTime) ?? savedTime,
      location: placeLabel(fields),
      pictureUrl,
    },
    status: date !== null && date < today ? 'past' : 'upcoming',
  };
}

/**
 * Only the fields the exec changed, so saving an edit leaves everything else exactly as it was. The place is
 * saved as a whole when any part of it changed, so the building, room, link and old location always agree.
 */
export function changedEventFields(values: EventFormValues, changed: ChangedFields, category: Event['category']): Partial<EventFields> {
  const fields = toEventFields(values, category);
  const placeChanged = PLACE_FIELDS.some((field) => changed[field]);
  return {
    ...(changed.title && { title: fields.title }),
    ...(changed.date && { date: fields.date }),
    ...((changed.time || changed.length) && { startTime: fields.startTime, endTime: fields.endTime }),
    ...(placeChanged && {
      format: fields.format,
      buildingCode: fields.buildingCode,
      room: fields.room,
      meetingUrl: fields.meetingUrl,
      location: fields.location,
    }),
    ...(changed.description && { description: fields.description }),
  };
}

/** Times shown on tickets and import views from v2's `start_time` / `end_time`. */
export function eventTimeLabel(event: Pick<Event, 'startTime' | 'endTime'>): string | null {
  return formatEventWhen(event.startTime, event.endTime);
}

/** What a ticket draws from a saved or previewed event. */
export function toTicketFace(
  event: Pick<Event, 'title' | 'date' | 'startTime' | 'endTime' | 'format' | 'buildingCode' | 'room' | 'location' | 'pictureUrl'>,
): TicketFace {
  return {
    title: event.title,
    date: event.date,
    time: formatEventWhen(event.startTime, event.endTime),
    location: placeLabel(event),
    pictureUrl: event.pictureUrl,
  };
}

// Re-export for CSV parsing of free-text times in a spreadsheet.
export { toPickerTime };
export { EVENT_CATEGORIES };
