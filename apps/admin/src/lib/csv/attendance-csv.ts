/**
 * An event's attendance as a CSV file, for FOSSA, and reading one back in: an earlier export, or a Google Form's
 * responses when an event used a form instead of check-in. Unlike the other lists, a file here isn't matched by
 * id. People are matched by email, columns are found by name in any case or spacing ("First name" is
 * `first_name`), and every other column a form adds is kept as an answer under its heading.
 */
import { type Attendee, type ImportedAttendee, ImportedAttendeeSchema } from '../../types/attendance';
import { clubDateTime } from '../time/dates';
import { readCsv } from './csv';
import type { CsvExport } from './csv-formats';
import { type ImportProblem, readImportFile } from './csv-import';

const EXPORT_COLUMNS = ['first_name', 'last_name', 'email', 'checked_in_at', 'source', 'added_by'] as const;

/** The columns an import reads a person from, and the headings each may have ("Email address" is Google Forms'). */
const PERSON_COLUMNS = {
  firstName: ['firstname'],
  lastName: ['lastname'],
  email: ['email', 'emailaddress'],
} as const;

/** The export's columns about the check-in itself, so reading an export back doesn't keep them as answers. */
const CHECKIN_COLUMNS = ['checkedinat', 'source', 'addedby'];

/** A heading compared by its letters and digits only, so "First name", "first_name" and "FirstName" are the same. */
const headingKey = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * The export for an event's list: the person, when and how they got on it, then one column per extra question
 * anyone answered.
 */
export function attendanceExport(attendees: readonly Attendee[]): CsvExport<string, Attendee> {
  const questions = [...new Set(attendees.flatMap((attendee) => Object.keys(attendee.answers)))];
  return {
    fileName: 'lcs-attendance',
    columns: [...EXPORT_COLUMNS, ...questions],
    toRow: (attendee) => ({
      ...Object.fromEntries(questions.map((question) => [question, attendee.answers[question] ?? ''])),
      first_name: attendee.firstName,
      last_name: attendee.lastName,
      email: attendee.email,
      checked_in_at: clubDateTime(attendee.createdAt),
      source: attendee.source,
      added_by: attendee.addedBy ?? '',
    }),
  };
}

/** A person read from the file, with the row they are on. */
export type ImportedRow = ImportedAttendee & Readonly<{ rowNumber: number }>;

/**
 * What importing a file would do: the problems that stop it, or the people it adds and how many it skips because
 * they are already on the list (or earlier in the same file). Any problem means nothing is imported.
 */
export type AttendanceImportPlan =
  | Readonly<{ status: 'problems'; problems: readonly ImportProblem[] }>
  | Readonly<{ status: 'ready'; added: readonly ImportedRow[]; skipped: number }>;

/** What importing a chosen file into a list that already has `saved` would do. */
export async function planAttendanceImportFile(
  file: File,
  saved: readonly Attendee[],
): Promise<AttendanceImportPlan> {
  const read = await readImportFile(file);
  return read.ok ? planAttendanceImport(read.text, saved) : problemsOnly([read.problem]);
}

/** What importing `text` into a list that already has `saved` would do. */
export function planAttendanceImport(text: string, saved: readonly Attendee[]): AttendanceImportPlan {
  const file = readCsv(text);
  if (file.status === 'unreadable') {
    const message = 'A quote (") in this row is never closed, so the file can\'t be read.';
    return problemsOnly([{ rowNumber: file.rowNumber, message }]);
  }

  const keys = file.header.map(headingKey);
  const columnOf = (headings: readonly string[]) => keys.findIndex((key) => headings.includes(key));
  const columns = {
    firstName: columnOf(PERSON_COLUMNS.firstName),
    lastName: columnOf(PERSON_COLUMNS.lastName),
    email: columnOf(PERSON_COLUMNS.email),
  };
  if (Object.values(columns).includes(-1)) {
    const message =
      'The file needs first name, last name and email columns. Google Forms calls the last one "Email address".';
    return problemsOnly([{ rowNumber: null, message }]);
  }
  if (file.rows.length === 0) return problemsOnly([{ rowNumber: null, message: 'This file has nobody in it.' }]);

  // Every other named column is an extra question, kept under its heading as written.
  const personColumns = new Set(Object.values(columns));
  const questionColumns = file.header.flatMap((heading, index) =>
    heading === '' || personColumns.has(index) || CHECKIN_COLUMNS.includes(keys[index]!) ? [] : [{ heading, index }],
  );

  const onList = new Set(saved.map((attendee) => attendee.email));
  const problems: ImportProblem[] = [];
  const added: ImportedRow[] = [];
  let skipped = 0;

  for (const { number: rowNumber, cells } of file.rows) {
    const cell = (index: number) => cells[index] ?? '';
    const answers = Object.fromEntries(
      questionColumns.flatMap(({ heading, index }) => {
        const answer = cell(index).trim();
        return answer === '' ? [] : [[heading, answer]];
      }),
    );
    const parsed = ImportedAttendeeSchema.safeParse({
      firstName: cell(columns.firstName),
      lastName: cell(columns.lastName),
      email: cell(columns.email),
      answers,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) problems.push({ rowNumber, message: issue.message });
      continue;
    }
    if (onList.has(parsed.data.email)) {
      skipped += 1;
      continue;
    }
    onList.add(parsed.data.email);
    added.push({ ...parsed.data, rowNumber });
  }

  return problems.length > 0 ? problemsOnly(problems) : { status: 'ready', added, skipped };
}

function problemsOnly(problems: readonly ImportProblem[]): AttendanceImportPlan {
  return { status: 'problems', problems };
}
