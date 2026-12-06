import { isJustIn, NEWEST_FIRST, nextSort, sortAttendees, usernameOf } from '../../../src/lib/checkin/door-list';
import type { Attendee } from '../../../src/types/attendance';

const person = (firstName: string, lastName: string, createdAt: string): Attendee => ({
  id: crypto.randomUUID(),
  eventId: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e',
  firstName,
  lastName,
  email: `${lastName.slice(0, 4).toLowerCase().padEnd(4, 'x')}1234@mylaurier.ca`,
  answers: {},
  source: 'qr',
  addedBy: null,
  createdAt,
});

const SAM = person('Sam', 'Rivera', '2026-12-11T00:02:00Z');
const PRIYA = person('priya', 'Natarajan', '2026-12-11T00:01:00Z');
const JORDAN = person('Jordan', 'Li', '2026-12-11T00:00:00Z');
const ALSO_SAM = person('Sam', 'Oduya', '2026-12-11T00:03:00Z');

describe('nextSort', () => {
  it('flips the direction when the same column is pressed again', () => {
    expect(nextSort(NEWEST_FIRST, 'createdAt')).toEqual({ column: 'createdAt', direction: 'ascending' });
  });

  it('starts a new column A to Z, and the time newest first', () => {
    expect(nextSort(NEWEST_FIRST, 'lastName')).toEqual({ column: 'lastName', direction: 'ascending' });
    expect(nextSort({ column: 'lastName', direction: 'ascending' }, 'createdAt')).toEqual(NEWEST_FIRST);
  });
});

describe('sortAttendees', () => {
  it('puts the newest first by default', () => {
    expect(sortAttendees([JORDAN, SAM, PRIYA], NEWEST_FIRST)).toEqual([SAM, PRIYA, JORDAN]);
  });

  it('sorts names A to Z whatever their case, and Z to A', () => {
    const byFirstName = sortAttendees([SAM, PRIYA, JORDAN], { column: 'firstName', direction: 'ascending' });
    expect(byFirstName.map((attendee) => attendee.firstName)).toEqual(['Jordan', 'priya', 'Sam']);
    const byLastNameZtoA = sortAttendees([SAM, PRIYA, JORDAN], { column: 'lastName', direction: 'descending' });
    expect(byLastNameZtoA).toEqual([SAM, PRIYA, JORDAN]);
  });

  it('keeps people with the same name newest first', () => {
    expect(sortAttendees([SAM, ALSO_SAM], { column: 'firstName', direction: 'ascending' })).toEqual([ALSO_SAM, SAM]);
  });

  it('leaves the list it was given as it was', () => {
    const list = [JORDAN, SAM];
    sortAttendees(list, NEWEST_FIRST);
    expect(list).toEqual([JORDAN, SAM]);
  });
});

describe('isJustIn', () => {
  it('is true for under a minute after checking in', () => {
    expect(isJustIn(SAM, new Date('2026-12-11T00:02:59Z'))).toBe(true);
    expect(isJustIn(SAM, new Date('2026-12-11T00:03:00Z'))).toBe(false);
  });
});

describe('usernameOf', () => {
  it('is the part of the email before the @', () => {
    expect(usernameOf('rive1234@mylaurier.ca')).toBe('rive1234');
    expect(usernameOf('a.ferreira@wlu.ca')).toBe('a.ferreira');
  });
});
