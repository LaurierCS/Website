/** Tests the Laurier email and username rules, and the add form's checks. */
import { AttendeeFieldsSchema, emailOf, isLaurierEmail, usernameRule } from '../../src/types/attendance';

describe('Laurier usernames', () => {
  it.each(['smit1234', 'lixx2087'])('accepts the student username %s', (username) => {
    expect(usernameRule('mylaurier.ca').test(username)).toBe(true);
  });

  it.each(['smi1234', 'smith1234', 'smit123', 'smit12345', 'SMIT1234', 'a.smith'])(
    'refuses %s at mylaurier.ca',
    (username) => {
      expect(usernameRule('mylaurier.ca').test(username)).toBe(false);
    },
  );

  it.each(['jsmith', 'a.ferreira', 'jsmith2'])('accepts the staff username %s', (username) => {
    expect(usernameRule('wlu.ca').test(username)).toBe(true);
  });

  it.each(['j smith', 'j_smith', 'jsmith@wlu.ca', ''])('refuses "%s" at wlu.ca', (username) => {
    expect(usernameRule('wlu.ca').test(username)).toBe(false);
  });
});

describe('isLaurierEmail', () => {
  it.each(['smit1234@mylaurier.ca', 'a.ferreira@wlu.ca'])('accepts %s', (email) => {
    expect(isLaurierEmail(email)).toBe(true);
  });

  it.each(['smit1234@gmail.com', 'a.ferreira@mylaurier.ca', 'smit1234@wlu.ca.evil.com', '@wlu.ca', 'smit1234'])(
    'refuses %s',
    (email) => {
      expect(isLaurierEmail(email)).toBe(false);
    },
  );
});

describe('adding someone by hand', () => {
  it('trims the names and lower-cases the username', () => {
    const parsed = AttendeeFieldsSchema.parse({ firstName: ' Sam ', lastName: 'Rivera', username: ' RIVE1234 ', domain: 'mylaurier.ca' });

    expect(parsed).toEqual({ firstName: 'Sam', lastName: 'Rivera', username: 'rive1234', domain: 'mylaurier.ca' });
    expect(emailOf(parsed)).toBe('rive1234@mylaurier.ca');
  });

  it("explains a username that breaks its domain's rule", () => {
    const parsed = AttendeeFieldsSchema.safeParse({ firstName: 'Sam', lastName: 'Rivera', username: 'srivera', domain: 'mylaurier.ca' });

    expect(parsed.error?.issues).toEqual([
      expect.objectContaining({ path: ['username'], message: 'Laurier usernames are 4 letters and 4 numbers, like smit1234.' }),
    ]);
  });

  it('asks for every field', () => {
    const parsed = AttendeeFieldsSchema.safeParse({ firstName: ' ', lastName: '', username: '', domain: 'wlu.ca' });

    expect(parsed.error?.issues.map((issue) => issue.message)).toEqual([
      'Enter their first name.',
      'Enter their last name.',
      'Enter their Laurier username.',
    ]);
  });

  it('refuses a name over 60 characters', () => {
    const parsed = AttendeeFieldsSchema.safeParse({ firstName: 'a'.repeat(61), lastName: 'Rivera', username: 'jsmith', domain: 'wlu.ca' });

    expect(parsed.error?.issues.map((issue) => issue.message)).toEqual(['Keep their first name under 60 characters.']);
  });
});
