/** Tests the attendance CSV: the export for FOSSA, and importing an export or a Google Form's responses. */
import { attendanceExport, planAttendanceImport, planAttendanceImportFile } from '../../../src/lib/csv/attendance-csv';
import { csvFile } from '../../../src/lib/csv/csv-formats';
import type { Attendee } from '../../../src/types/attendance';
import { lines } from './csv-test-helpers';

const EVENT_ID = '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b';

const SAM: Attendee = {
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  eventId: EVENT_ID,
  firstName: 'Sam',
  lastName: 'Rivera',
  email: 'rive1234@mylaurier.ca',
  answers: {},
  source: 'qr',
  addedBy: null,
  // 7:02 PM in Toronto.
  createdAt: '2026-12-11T00:02:00.123456+00:00',
};

const ANA: Attendee = {
  ...SAM,
  id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  firstName: 'Ana',
  lastName: 'Ferreira',
  email: 'a.ferreira@wlu.ca',
  answers: { 'Year of study': '3' },
  source: 'manual',
  addedBy: 'Sam Rivera',
};

const exported = (attendees: readonly Attendee[]) => csvFile(attendanceExport(attendees), attendees, '2026-12-10');

describe('the attendance export', () => {
  it('writes each person, when and how they came, and a column per extra question', () => {
    const file = exported([SAM, ANA]);

    expect(file.name).toBe('lcs-attendance-2026-12-10.csv');
    expect(lines(file.text)).toEqual([
      'first_name,last_name,email,checked_in_at,source,added_by,Year of study',
      'Sam,Rivera,rive1234@mylaurier.ca,2026-12-10 19:02,qr,,',
      'Ana,Ferreira,a.ferreira@wlu.ca,2026-12-10 19:02,manual,Sam Rivera,3',
    ]);
  });

  it('imports back unchanged: into the same list nobody is new, into an empty one everyone comes back', () => {
    const text = exported([SAM, ANA]).text;

    expect(planAttendanceImport(text, [SAM, ANA])).toEqual({ status: 'ready', added: [], skipped: 2 });
    expect(planAttendanceImport(text, [])).toEqual({
      status: 'ready',
      added: [
        { rowNumber: 2, firstName: 'Sam', lastName: 'Rivera', email: 'rive1234@mylaurier.ca', answers: {} },
        { rowNumber: 3, firstName: 'Ana', lastName: 'Ferreira', email: 'a.ferreira@wlu.ca', answers: { 'Year of study': '3' } },
      ],
      skipped: 0,
    });
  });
});

describe('importing attendance', () => {
  it("reads a Google Form's responses, keeping its other questions as answers", () => {
    const text = [
      'Timestamp,Email address,First name,Last name,How did you hear about us?',
      '2026/12/10 7:05:12 PM EST,NATA4410@mylaurier.ca, Priya ,Natarajan,Instagram',
    ].join('\r\n');

    expect(planAttendanceImport(text, [])).toEqual({
      status: 'ready',
      added: [
        {
          rowNumber: 2,
          firstName: 'Priya',
          lastName: 'Natarajan',
          email: 'nata4410@mylaurier.ca',
          answers: { Timestamp: '2026/12/10 7:05:12 PM EST', 'How did you hear about us?': 'Instagram' },
        },
      ],
      skipped: 0,
    });
  });

  it('skips people already on the list, or earlier in the file', () => {
    const text = ['first_name,last_name,email', 'Sam,Rivera,rive1234@mylaurier.ca', 'Jo,Li,lixx2087@mylaurier.ca', 'Jo,Li,LIXX2087@mylaurier.ca'].join('\r\n');

    const plan = planAttendanceImport(text, [SAM]);

    expect(plan).toMatchObject({ status: 'ready', added: [{ rowNumber: 3, email: 'lixx2087@mylaurier.ca' }], skipped: 2 });
  });

  it('refuses a row whose email is not a Laurier email, so nothing is imported', () => {
    const text = ['first_name,last_name,email', 'Jo,Li,lixx2087@mylaurier.ca', 'Sam,Rivera,sam.rivera@gmail.com'].join('\r\n');

    expect(planAttendanceImport(text, [])).toEqual({
      status: 'problems',
      problems: [{ rowNumber: 3, message: "This isn't a Laurier email, like smit1234@mylaurier.ca or jsmith@wlu.ca." }],
    });
  });

  it('refuses a row with a name missing', () => {
    const text = ['first_name,last_name,email', ',Li,lixx2087@mylaurier.ca'].join('\r\n');

    expect(planAttendanceImport(text, [])).toEqual({ status: 'problems', problems: [{ rowNumber: 2, message: 'Enter their first name.' }] });
  });

  it('needs the name and email columns', () => {
    const plan = planAttendanceImport('Name,Email\r\nSam Rivera,rive1234@mylaurier.ca', []);

    expect(plan).toEqual({
      status: 'problems',
      problems: [{ rowNumber: null, message: 'The file needs first name, last name and email columns. Google Forms calls the last one "Email address".' }],
    });
  });

  it('says when the file has nobody in it', () => {
    expect(planAttendanceImport('first_name,last_name,email\r\n', [])).toEqual({
      status: 'problems',
      problems: [{ rowNumber: null, message: 'This file has nobody in it.' }],
    });
  });

  it('reads a chosen file, and refuses one far too big to be a club list', async () => {
    const chosen = new File(['first_name,last_name,email\r\nJo,Li,lixx2087@mylaurier.ca'], 'responses.csv', { type: 'text/csv' });
    expect(await planAttendanceImportFile(chosen, [])).toMatchObject({ status: 'ready', added: [{ rowNumber: 2 }] });

    const huge = new File(['x'.repeat(1_000_001)], 'huge.csv', { type: 'text/csv' });
    expect(await planAttendanceImportFile(huge, [])).toMatchObject({ status: 'problems', problems: [{ rowNumber: null }] });
  });
});
