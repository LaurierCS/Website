/**
 * Dates and times shown in the admin, always in the club's time zone (Toronto), never the viewer's.
 */
const CLUB_TIME_ZONE = 'America/Toronto';

const DAY = new Intl.DateTimeFormat('en-CA', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
// en-CA writes dates as YYYY-MM-DD, the same shape as an event's `date`.
const ISO_DAY = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: CLUB_TIME_ZONE });

/**
 * An event's `YYYY-MM-DD` day, e.g. "Thursday, November 12, 2026". The day is already a calendar date in the club's zone,
 * so it is formatted as-is (in UTC) rather than shifted by the viewer's zone.
 */
export function formatEventDay(isoDate: string): string {
  return DAY.format(new Date(`${isoDate}T00:00:00Z`));
}

const SHORT_DAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** An event's `YYYY-MM-DD` day where space is short, e.g. "Sat, Nov 21". Formatted in UTC, like `formatEventDay`. */
export function shortEventDay(isoDate: string): string {
  return SHORT_DAY.format(new Date(`${isoDate}T00:00:00Z`));
}

const DAY_WITH_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** An event's `YYYY-MM-DD` day with its year, short, e.g. "Nov 19, 2026". Formatted in UTC, like `formatEventDay`. */
export function shortEventDayWithYear(isoDate: string): string {
  return DAY_WITH_YEAR.format(new Date(`${isoDate}T00:00:00Z`));
}

const STUB_WEEKDAY = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const STUB_DAY = new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: 'UTC' });
const STUB_MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** An event's `YYYY-MM-DD` day in the pieces a ticket stub prints: "Thu", "26" and "Nov 2026". */
export function stubDay(isoDate: string): Readonly<{ weekday: string; day: string; month: string }> {
  // Formatted in UTC for the same reason as `formatEventDay`: the day is already the club's.
  const date = new Date(`${isoDate}T00:00:00Z`);
  return { weekday: STUB_WEEKDAY.format(date), day: STUB_DAY.format(date), month: STUB_MONTH.format(date) };
}

/**
 * Today as `YYYY-MM-DD` in the club's zone, to compare with an event's `date`. Late on a Tuesday evening it is
 * still Tuesday here, even though it is already Wednesday in UTC.
 */
export function clubToday(now: Date = new Date()): string {
  return ISO_DAY.format(now);
}

const CLUB_WALL_CLOCK = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: CLUB_TIME_ZONE,
});

/** What the club's clocks read at `moment`, written as if it were UTC, so the two can be subtracted. */
function clubWallTime(moment: Date): number {
  const parts = Object.fromEntries(CLUB_WALL_CLOCK.formatToParts(moment).map((part) => [part.type, part.value]));
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
}

/**
 * The last minute of a `YYYY-MM-DD` day in the club's zone (11:59 PM there), as an ISO time: what "closes on Friday"
 * means wherever the admin is. The zone's offset is read for that day, so it is right on both sides of a clock change.
 */
export function clubEndOfDay(isoDate: string): string {
  const wanted = Date.parse(`${isoDate}T23:59:00Z`);
  const guess = new Date(wanted);
  const offset = clubWallTime(guess) - wanted;
  return new Date(wanted - offset).toISOString();
}

const CLUB_CLOCK = new Intl.DateTimeFormat('en-CA', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: CLUB_TIME_ZONE,
});

/**
 * A moment (an ISO time, like a check-in's) as the club's day and 24-hour time, e.g. "2026-12-06 19:02": a shape
 * spreadsheets read as a date and time.
 */
export function clubDateTime(isoTime: string): string {
  const moment = new Date(isoTime);
  return `${ISO_DAY.format(moment)} ${CLUB_CLOCK.format(moment)}`;
}

const CLUB_TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: CLUB_TIME_ZONE });
const CLUB_SHORT_DAY = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: CLUB_TIME_ZONE,
});

/** A moment's time of day in the club's zone, the way people say it, e.g. "7:02 PM". */
export function clubTime(isoTime: string): string {
  return CLUB_TIME.format(new Date(isoTime));
}

/** A moment's day in the club's zone, short, e.g. "Thu, Dec 11"; "Today" when it is today there. */
export function clubDay(isoTime: string, now: Date = new Date()): string {
  const moment = new Date(isoTime);
  return ISO_DAY.format(moment) === ISO_DAY.format(now) ? 'Today' : CLUB_SHORT_DAY.format(moment);
}

/**
 * A moment as a status line says it: just the time when it is today in the club's zone ("6:45 PM"), with its day
 * otherwise ("Thu, Dec 11 at 6:45 PM").
 */
export function clubWhen(isoTime: string, now: Date = new Date()): string {
  const moment = new Date(isoTime);
  const time = CLUB_TIME.format(moment);
  return ISO_DAY.format(moment) === ISO_DAY.format(now) ? time : `${CLUB_SHORT_DAY.format(moment)} at ${time}`;
}

// How the site and the table write an event's time: "7:30PM". Older rows sometimes have a space or lower case.
const STORED_TIME = /^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i;

/** A time picker's `19:30` written the way events store it, `7:30PM`. */
export function toStoredTime(pickerTime: string): string {
  const [hours = 0, minutes = 0] = pickerTime.split(':').map(Number);
  const suffix = hours < 12 ? 'AM' : 'PM';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')}${suffix}`;
}

/**
 * A stored time such as `7:30PM`, `7:30 pm` or `7PM` as a time picker's `19:30`. Null when the text isn't a
 * time (say, "TBD"), so the form can show it as written instead of guessing.
 */
export function toPickerTime(stored: string): string | null {
  const match = STORED_TIME.exec(stored.trim());
  if (!match) return null;
  const [, hourText = '', minuteText = '00', half = ''] = match;
  const hours = Number(hourText);
  const minutes = Number(minuteText);
  if (hours < 1 || hours > 12 || minutes > 59) return null;
  const hours24 = (hours % 12) + (half.toLowerCase() === 'p' ? 12 : 0);
  return `${String(hours24).padStart(2, '0')}:${minuteText}`;
}

/** A PostgreSQL `time` (`17:30:00`) as a time picker's `17:30`. */
export function dbTimeToPicker(dbTime: string): string | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(dbTime.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${match[2]}`;
}

/** A time picker's `19:30` as PostgreSQL `time`, `19:30:00`. */
export function pickerTimeToDbTime(pickerTime: string): string {
  const [hours = 0, minutes = 0] = pickerTime.split(':').map(Number);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
}

/** A PostgreSQL `time` written the way tickets and CSV files show it, e.g. `7:30PM`. */
export function dbTimeToStored(dbTime: string): string {
  const picker = dbTimeToPicker(dbTime);
  if (!picker) return dbTime;
  return toStoredTime(picker);
}

/** Minutes into the day of a time picker's `19:30`, or of PostgreSQL's `19:30:00`. Null when it isn't a time. */
function minutesOfDay(time: string): number | null {
  const picker = dbTimeToPicker(time);
  if (!picker) return null;
  const [hours = 0, minutes = 0] = picker.split(':').map(Number);
  return hours * 60 + minutes;
}

/** How many minutes an event runs, from its start and end times. Null when either isn't a time or the end isn't later. */
export function minutesBetween(startTime: string, endTime: string): number | null {
  const start = minutesOfDay(startTime);
  const end = minutesOfDay(endTime);
  return start === null || end === null || end <= start ? null : end - start;
}

/**
 * The PostgreSQL `time` an event ends at, from a time picker's start (`19:30`) and its length in minutes. Null
 * when it would end at or after midnight, since an event's end must be later the same day.
 */
export function endTimeFor(pickerTime: string, minutes: number): string | null {
  const start = minutesOfDay(pickerTime);
  if (start === null) return null;
  const end = start + minutes;
  if (end >= 24 * 60) return null;
  return `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}:00`;
}

/** A length in minutes as the event form says it: "30 min", "1 hour", "1 h 30 min", "2 hours". */
export function formatLength(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return hours === 1 ? '1 hour' : `${hours} hours`;
  return `${hours} h ${rest} min`;
}

/** Start and end times for a ticket line; null when the start isn't set. */
export function formatEventWhen(startTime: string | null, endTime: string | null): string | null {
  if (!startTime) return null;
  const start = dbTimeToStored(startTime);
  if (!endTime) return start;
  return `${start} - ${dbTimeToStored(endTime)}`;
}
