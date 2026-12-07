import {
  clubDateTime,
  clubDay,
  clubEndOfDay,
  clubTime,
  clubToday,
  clubWhen,
  endTimeFor,
  formatLength,
  minutesBetween,
  shortEventDay,
  stubDay,
  toPickerTime,
  toStoredTime,
} from '../../../src/lib/time/dates';

describe('stubDay', () => {
  it('splits a day into the weekday, the day of the month and the month with its year', () => {
    expect(stubDay('2026-11-26')).toEqual({ weekday: 'Thu', day: '26', month: 'Nov 2026' });
  });

  it('writes the first of the month without a leading zero', () => {
    expect(stubDay('2026-12-01')).toEqual({ weekday: 'Tue', day: '1', month: 'Dec 2026' });
  });
});

describe('shortEventDay', () => {
  it('writes a day short, with no year and no leading zero', () => {
    expect(shortEventDay('2026-11-21')).toBe('Sat, Nov 21');
    expect(shortEventDay('2026-12-01')).toBe('Tue, Dec 1');
  });
});

describe('clubDateTime', () => {
  it("writes a moment as the club's day and 24-hour time, even when UTC is already the next day", () => {
    expect(clubDateTime('2026-12-11T00:02:00.123456+00:00')).toBe('2026-12-10 19:02');
  });
});

describe('clubTime', () => {
  it("says a moment's time in Toronto, not UTC", () => {
    expect(clubTime('2026-12-11T00:02:00+00:00')).toBe('7:02 PM');
  });
});

describe('clubDay', () => {
  const evening = new Date('2026-12-10T23:00:00Z'); // 6pm Thursday in Toronto

  it("is Today for a moment later the same day in Toronto, even when UTC is on the next day", () => {
    expect(clubDay('2026-12-11T03:00:00+00:00', evening)).toBe('Today');
  });

  it('is the short day for another day', () => {
    expect(clubDay('2026-12-17T23:45:00+00:00', evening)).toBe('Thu, Dec 17');
  });
});

describe('clubWhen', () => {
  const evening = new Date('2026-12-10T23:00:00Z'); // 6pm Thursday in Toronto

  it('says only the time for a moment later the same day in Toronto', () => {
    // 10pm Thursday in Toronto is already Friday in UTC.
    expect(clubWhen('2026-12-11T03:00:00+00:00', evening)).toBe('10:00 PM');
  });

  it('adds the day for a moment on another day', () => {
    expect(clubWhen('2026-12-17T23:45:00+00:00', evening)).toBe('Thu, Dec 17 at 6:45 PM');
  });
});

describe('clubToday', () => {
  it("is still the club's day late in the evening, when UTC has moved on", () => {
    // 9:30pm Tuesday in Toronto is 2:30am Wednesday in UTC.
    expect(clubToday(new Date('2026-11-18T02:30:00Z'))).toBe('2026-11-17');
  });

  it('turns over at midnight in Toronto', () => {
    expect(clubToday(new Date('2026-11-18T05:00:00Z'))).toBe('2026-11-18');
  });
});

describe('toStoredTime', () => {
  it.each([
    ['19:30', '7:30PM'],
    ['09:05', '9:05AM'],
    ['12:00', '12:00PM'],
    ['00:15', '12:15AM'],
  ])('writes %s as %s', (picker, stored) => {
    expect(toStoredTime(picker)).toBe(stored);
  });
});

describe('toPickerTime', () => {
  it.each([
    ['7:30PM', '19:30'],
    ['7:30 pm', '19:30'],
    ['7PM', '19:00'],
    ['12:15AM', '00:15'],
    ['12:00PM', '12:00'],
    ['9:05 a.m.', '09:05'],
  ])('reads %s as %s', (stored, picker) => {
    expect(toPickerTime(stored)).toBe(picker);
  });

  it.each(['TBD', '13:00PM', '7:75PM', '19:30', ''])('gives up on %j instead of guessing', (stored) => {
    expect(toPickerTime(stored)).toBeNull();
  });
});

describe('event lengths', () => {
  it('counts the minutes between a start and an end', () => {
    expect(minutesBetween('19:30:00', '21:00:00')).toBe(90);
  });

  it.each([['21:00:00', '19:30:00'], ['19:30:00', '19:30:00'], ['TBD', '21:00:00']])(
    'has no length from %j to %j',
    (start, end) => {
      expect(minutesBetween(start, end)).toBeNull();
    },
  );

  it('finds the end time from a start and a length', () => {
    expect(endTimeFor('19:30', 90)).toBe('21:00:00');
    expect(endTimeFor('09:05', 30)).toBe('09:35:00');
  });

  it('has no end time at or after midnight', () => {
    expect(endTimeFor('23:00', 60)).toBeNull();
    expect(endTimeFor('23:00', 59)).toBe('23:59:00');
  });

  it.each([[30, '30 min'], [60, '1 hour'], [90, '1 h 30 min'], [120, '2 hours']])('writes %i minutes as %j', (minutes, label) => {
    expect(formatLength(minutes)).toBe(label);
  });
});

describe('clubEndOfDay', () => {
  it('is 11:59 PM in Waterloo, in winter and in summer', () => {
    expect(clubEndOfDay('2026-12-19')).toBe('2026-12-20T04:59:00.000Z');
    expect(clubEndOfDay('2026-07-01')).toBe('2026-07-02T03:59:00.000Z');
  });

  it('uses the offset after the clock changes on the day itself', () => {
    // Clocks went back at 2 AM on Sunday 2026-11-01, so that evening is already on standard time.
    expect(clubEndOfDay('2026-11-01')).toBe('2026-11-02T04:59:00.000Z');
    // And forward on 2026-03-08.
    expect(clubEndOfDay('2026-03-08')).toBe('2026-03-09T03:59:00.000Z');
  });
});
