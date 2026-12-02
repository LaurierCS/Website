import { COMPANIES_CSV } from '../../../src/lib/csv/companies-csv';
import { choiceIn, csvFile } from '../../../src/lib/csv/csv-formats';
import { EVENTS_EXPORT } from '../../../src/lib/csv/events-csv';
import { guestsCsv } from '../../../src/lib/csv/guests-csv';
import { TEAM_CSV } from '../../../src/lib/csv/team-csv';
import { CATEGORY_NAMES } from '../../../src/lib/ui/event-labels';
import { EVENT_CATEGORIES } from '../../../src/types/event';

describe('CSV files for each list', () => {
  it('names the file for the list and the day', () => {
    expect(csvFile(EVENTS_EXPORT, [], '2026-11-22').name).toBe('lcs-events-2026-11-22.csv');
    expect(csvFile(TEAM_CSV, [], '2026-11-22').name).toBe('lcs-team-2026-11-22.csv');
    expect(csvFile(guestsCsv([]), [], '2026-11-22').name).toBe('lcs-guests-2026-11-22.csv');
    expect(csvFile(COMPANIES_CSV, [], '2026-11-22').name).toBe('lcs-companies-2026-11-22.csv');
  });
});

describe('a choice written in a cell', () => {
  it.each(['meet_the_pros', 'Meet the Pros', '  MEET THE PROS ', 'MEET_THE_PROS'])('reads %j as its code', (text) => {
    expect(choiceIn(text, EVENT_CATEGORIES, CATEGORY_NAMES)).toBe('meet_the_pros');
  });

  it('is null when it names none of the choices', () => {
    expect(choiceIn('party', EVENT_CATEGORIES, CATEGORY_NAMES)).toBeNull();
    expect(choiceIn('', EVENT_CATEGORIES, CATEGORY_NAMES)).toBeNull();
  });
});
