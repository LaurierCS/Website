// The `checkin` Edge Function's input rules. The function runs on Deno, which isn't set up here, so its
// plain-TypeScript parts are tested with the site's tests: the site is the page that calls it.
import { describe, expect, it } from 'vitest';
import { readSubmit } from '../../../../supabase/functions/checkin/rules.ts';

const SAM = { code: 'KQRT', firstName: 'Sam', lastName: 'Rivera', username: 'rive1234', domain: 'mylaurier.ca', source: 'qr' };

describe('readSubmit', () => {
  it('reads a check-in, trimming the names and putting the email and code in their saved case', () => {
    expect(readSubmit({ ...SAM, firstName: '  Sam ', username: ' RIVE1234 ', code: 'kqrt ' })).toEqual({
      kind: 'checkin',
      checkin: { code: 'KQRT', firstName: 'Sam', lastName: 'Rivera', email: 'rive1234@mylaurier.ca', source: 'qr' },
    });
  });

  it.each([
    ['mylaurier.ca', 'smit1234', true],
    ['mylaurier.ca', 'lixx2087', true],
    ['mylaurier.ca', 'smith123', false],
    ['mylaurier.ca', 'smit12345', false],
    ['mylaurier.ca', 'jsmith', false],
    ['wlu.ca', 'jsmith', true],
    ['wlu.ca', 'j.smith2', true],
    ['wlu.ca', 'j smith', false],
    ['wlu.ca', 'j_smith', false],
  ])('on %s, takes %s: %s', (domain, username, valid) => {
    expect(readSubmit({ ...SAM, domain, username }).kind).toBe(valid ? 'checkin' : 'invalid');
  });

  it('says what is wrong with every field the page should never have sent', () => {
    expect(readSubmit({ ...SAM, firstName: ' ', lastName: 'x'.repeat(61), domain: 'gmail.com', source: 'scan' })).toEqual({
      kind: 'invalid',
      problems: [
        'firstName is required.',
        'lastName is longer than 60 characters.',
        'domain must be one of mylaurier.ca, wlu.ca.',
        'source must be qr or typed.',
      ],
    });
  });

  it('takes names up to 60 characters', () => {
    expect(readSubmit({ ...SAM, lastName: 'x'.repeat(60) }).kind).toBe('checkin');
  });

  it.each(['KQRI', 'KQRL', 'KQRO', 'KQR', 'KQRTS', 'KQ1T', ''])('treats %j as a wrong code, since no event has it', (code) => {
    expect(readSubmit({ ...SAM, code })).toEqual({ kind: 'wrong_code' });
  });

  it('checks the person before the code, so bad input is never counted as a guess', () => {
    expect(readSubmit({ ...SAM, code: 'KQRO', username: 'nope' }).kind).toBe('invalid');
  });
});
