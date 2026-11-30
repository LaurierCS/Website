import { describe, expect, it } from 'vitest';
import { toIcs } from '../../src/lib/calendar';
import { toEventPage } from '../../src/lib/event-page';
import { eventRow, URLS } from '../fixtures/event-page';

const STAMP = new Date('2026-11-12T15:04:05.678Z');
const PAGE = 'https://lauriercs.org/events/meet-the-pros-2026';

function calendarFor(overrides: Record<string, unknown> = {}): string {
  const event = toEventPage(eventRow(overrides), URLS);
  if (!event) throw new Error('The test event could not be read.');
  return toIcs(event, PAGE, STAMP);
}

/** The file's lines with folded lines joined back up, as a calendar app reads them. */
const lines = (ics: string) => ics.replace(/\r\n /g, '').split('\r\n');

describe('the calendar file', () => {
  it('puts the event at its time in Toronto, with the rules for that time zone', () => {
    const ics = lines(calendarFor());

    expect(ics).toContain('DTSTART;TZID=America/Toronto:20261119T193000');
    expect(ics).toContain('DTEND;TZID=America/Toronto:20261119T213000');
    expect(ics).toContain('TZID:America/Toronto');
    expect(ics).toContain('UID:meet-the-pros-2026@lauriercs.org');
    expect(ics).toContain('DTSTAMP:20261112T150405Z');
  });

  it('names the place, escapes the text, and links back to the page', () => {
    const ics = lines(calendarFor({ title: 'Pizza, Pop; and Code' }));

    expect(ics).toContain('SUMMARY:Pizza\\, Pop\\; and Code');
    expect(ics).toContain('LOCATION:Lazaridis Hall\\, room 3094');
    expect(ics).toContain(`URL:${PAGE}`);
    expect(ics.find((line) => line.startsWith('DESCRIPTION:'))).toBe(`DESCRIPTION:Bring **questions**.\\n\\n${PAGE}`);
  });

  it('makes an event with no time yet a whole-day one, and an online one located at its link', () => {
    const ics = lines(
      calendarFor({ start_time: null, end_time: null, format: 'online', building_code: null, room: null, meeting_url: 'https://zoom.us/j/1' }),
    );

    expect(ics).toContain('DTSTART;VALUE=DATE:20261119');
    expect(ics.some((line) => line.startsWith('DTEND'))).toBe(false);
    expect(ics).toContain('LOCATION:https://zoom.us/j/1');
  });

  it('folds lines longer than 75 characters', () => {
    const raw = calendarFor({ description: 'x'.repeat(200) });

    expect(raw.split('\r\n').every((line) => line.length <= 75)).toBe(true);
  });
});
