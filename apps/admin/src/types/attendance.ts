/**
 * Event check-in as the admin works with it, matching the v2 `event_checkin` and `event_attendance` tables: an
 * event's check-in settings, when it is open, and the people who came. The rules for Laurier emails and check-in
 * codes live here, so the add form, the CSV import and the code generator all use the same ones.
 */
import { z } from 'zod';

/** The email domains a Laurier student or staff member can check in with; the first is the default. */
export const LAURIER_DOMAINS = ['mylaurier.ca', 'wlu.ca'] as const;
export type LaurierDomain = (typeof LAURIER_DOMAINS)[number];

/**
 * The username rule for a domain. A student username is 4 letters and 4 digits (`smit1234`; short last names are
 * padded with x, like `lixx1234`); a staff username is letters, digits and dots.
 */
export function usernameRule(domain: LaurierDomain): RegExp {
  return domain === 'mylaurier.ca' ? /^[a-z]{4}[0-9]{4}$/ : /^[a-z0-9.]+$/;
}

/** What to say when a username breaks its domain's rule. */
export const USERNAME_HINTS: Readonly<Record<LaurierDomain, string>> = {
  'mylaurier.ca': 'Laurier usernames are 4 letters and 4 numbers, like smit1234.',
  'wlu.ca': 'Use letters, numbers and dots, like jsmith.',
};

/** Whether `email` (already trimmed and lower case) is a Laurier email by the rules above. */
export function isLaurierEmail(email: string): boolean {
  const at = email.lastIndexOf('@');
  const domain = LAURIER_DOMAINS.find((known) => known === email.slice(at + 1));
  return at > 0 && domain !== undefined && usernameRule(domain).test(email.slice(0, at));
}

/** The letters a check-in code is made of: every capital letter except I, L and O, which look like 1, 1 and 0. */
export const CHECKIN_CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CHECKIN_CODE_LENGTH = 4;
export const CheckinCodeSchema = z.string().regex(new RegExp(`^[${CHECKIN_CODE_LETTERS}]{${CHECKIN_CODE_LENGTH}}$`));

/** A Google Form people are sent to instead of being checked in here. */
export const CheckinFormUrlSchema = z
  .string()
  .trim()
  .regex(/^https:\/\/\S+$/, "Paste the form's full link, starting with https://.");

/** One event's check-in: on or off, its code (none until one is made) and an optional Google Form. */
export const CheckinSettingsSchema = z.object({
  enabled: z.boolean(),
  code: CheckinCodeSchema.nullable(),
  formUrl: CheckinFormUrlSchema.nullable(),
});
export type CheckinSettings = Readonly<z.infer<typeof CheckinSettingsSchema>>;

/** The settings of an event that has never had check-in set up. */
export const NO_CHECKIN: CheckinSettings = { enabled: false, code: null, formUrl: null };

/**
 * When an event's check-in is open, as ISO times: from 15 minutes before it starts until it ends. Null when the
 * event has no start time, so check-in can't open. The database works this out; the admin only shows it.
 */
export const CheckinWindowSchema = z.object({
  opensAt: z.iso.datetime({ offset: true }),
  closesAt: z.iso.datetime({ offset: true }),
});
export type CheckinWindow = Readonly<z.infer<typeof CheckinWindowSchema>>;

/** An event's check-in settings with its window, for its Check-in tab. */
export type EventCheckin = Readonly<{ settings: CheckinSettings; window: CheckinWindow | null }>;

/**
 * The event check-in is about right now, for the banner on the Events page: the one that is open, or else the next
 * one coming up. A coming-up event with no start time has no times yet.
 */
export const CheckinEventSchema = z.object({
  eventId: z.uuid(),
  title: z.string(),
  enabled: z.boolean(),
  state: z.enum(['open', 'next']),
  opensAt: z.iso.datetime({ offset: true }).nullable(),
  closesAt: z.iso.datetime({ offset: true }).nullable(),
});
export type CheckinEvent = Readonly<z.infer<typeof CheckinEventSchema>>;

/** How someone got on an event's list: scanned the QR code, typed the code, added by an admin, or imported. */
export const ATTENDANCE_SOURCES = ['qr', 'typed', 'manual', 'import'] as const;
export type AttendanceSource = (typeof ATTENDANCE_SOURCES)[number];

const NameSchema = (label: string) =>
  z.string().trim().min(1, `Enter their ${label}.`).max(60, `Keep their ${label} under 60 characters.`);

/** Someone on an event's list. `addedBy` is the admin who added them by hand, and only set for `manual`. */
export const AttendeeSchema = z.object({
  id: z.uuid(),
  eventId: z.uuid(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().refine(isLaurierEmail),
  /** Answers to extra questions, by question, like a Google Form's other columns. */
  answers: z.record(z.string(), z.string()),
  source: z.enum(ATTENDANCE_SOURCES),
  addedBy: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type Attendee = Readonly<z.infer<typeof AttendeeSchema>>;

/** Someone an admin adds by hand: their name and Laurier username, checked against the domain's rule. */
export const AttendeeFieldsSchema = z
  .object({
    firstName: NameSchema('first name'),
    lastName: NameSchema('last name'),
    username: z.string().trim().toLowerCase().min(1, 'Enter their Laurier username.'),
    domain: z.enum(LAURIER_DOMAINS),
  })
  .superRefine(({ username, domain }, context) => {
    if (username !== '' && !usernameRule(domain).test(username)) {
      context.addIssue({ code: 'custom', path: ['username'], message: USERNAME_HINTS[domain] });
    }
  });
export type AttendeeFields = Readonly<z.infer<typeof AttendeeFieldsSchema>>;

/** The email an added person is saved with. */
export const emailOf = ({ username, domain }: Pick<AttendeeFields, 'username' | 'domain'>) => `${username}@${domain}`;

/** One person read from a CSV import, as the database saves them. */
export const ImportedAttendeeSchema = z.object({
  firstName: NameSchema('first name'),
  lastName: NameSchema('last name'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isLaurierEmail, "This isn't a Laurier email, like smit1234@mylaurier.ca or jsmith@wlu.ca."),
  answers: z.record(z.string(), z.string()),
});
export type ImportedAttendee = Readonly<z.infer<typeof ImportedAttendeeSchema>>;
