/**
 * An event as a calendar file (`.ics`), for "Add to calendar". Times are written in the club's time zone with its
 * rules included, so the event lands at the right hour in any calendar app, wherever the student is.
 */
import type { EventPage } from './event-page';

// America/Toronto: Eastern time, with daylight time from the second Sunday of March to the first Sunday of November.
const TORONTO = [
  'BEGIN:VTIMEZONE',
  'TZID:America/Toronto',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0400',
  'TZNAME:EDT',
  'DTSTART:19700308T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0400',
  'TZOFFSETTO:-0500',
  'TZNAME:EST',
  'DTSTART:19701101T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

/** Text as a calendar file needs it: backslashes, commas, semicolons and line breaks escaped. */
function text(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, '\\n');
}

/** Lines longer than 75 characters are folded onto the next, starting with a space, as calendar files require. */
function fold(line: string): string {
  const parts = [line.slice(0, 75)];
  for (let start = 75; start < line.length; start += 74) parts.push(` ${line.slice(start, start + 74)}`);
  return parts.join('\r\n');
}

const compactDate = (date: string) => date.replaceAll('-', '');
const compactTime = (time: string) => `${time.replace(':', '')}00`;

/** Where the event is, in words, for the calendar's location field. */
function locationOf(event: EventPage): string | null {
  if (event.place.kind === 'online') return event.place.meetingUrl ?? 'Online';
  const { building, room, label } = event.place;
  return building ? [building, room && `room ${room}`].filter(Boolean).join(', ') : label;
}

/**
 * The event as a calendar file. `pageUrl` is the event's page, added to the notes; `stamp` is when the file was
 * made. An event with no time yet is a whole-day event; one with no end time ends when it starts.
 */
export function toIcs(event: EventPage, pageUrl: string, stamp: Date): string {
  const when = event.startTime
    ? [
        `DTSTART;TZID=America/Toronto:${compactDate(event.date)}T${compactTime(event.startTime)}`,
        ...(event.endTime ? [`DTEND;TZID=America/Toronto:${compactDate(event.date)}T${compactTime(event.endTime)}`] : []),
      ]
    : [`DTSTART;VALUE=DATE:${compactDate(event.date)}`];
  const location = locationOf(event);
  const notes = [event.description, pageUrl].filter(Boolean).join('\n\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Laurier Computing Society//lauriercs.org//EN',
    'CALSCALE:GREGORIAN',
    ...(event.startTime ? TORONTO : []),
    'BEGIN:VEVENT',
    `UID:${event.slug}@lauriercs.org`,
    `DTSTAMP:${stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    ...when,
    `SUMMARY:${text(event.title)}`,
    ...(location ? [`LOCATION:${text(location)}`] : []),
    `DESCRIPTION:${text(notes)}`,
    `URL:${pageUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
