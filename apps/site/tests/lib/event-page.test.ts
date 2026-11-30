import { describe, expect, it } from 'vitest';
import { countdown, pageColour, platformOf, textOn, toEventPage } from '../../src/lib/event-page';
import { eventRow, URLS } from '../fixtures/event-page';

describe('toEventPage', () => {
  const page = toEventPage(eventRow(), URLS);

  it('reads the event and where it is', () => {
    expect(page).toMatchObject({
      slug: 'meet-the-pros-2026',
      title: 'Meet the Pros',
      category: 'meet_the_pros',
      startTime: '19:30',
      endTime: '21:30',
      place: { kind: 'in_person', label: 'LH3094', building: 'Lazaridis Hall', room: '3094' },
      highlights: ['food', 'speaker_series'],
      dressCode: 'Business casual',
      posterUrl: 'https://cdn.test/posters/mtp/poster.png',
    });
  });

  it('turns the description into safe HTML', () => {
    expect(page?.descriptionHtml).toContain('<strong>questions</strong>');
    expect(toEventPage(eventRow({ description: '  ' }), URLS)?.descriptionHtml).toBeNull();
  });

  it('puts the topics, resources and speakers in their saved order', () => {
    expect(page?.topics.map((topic) => topic.text)).toEqual(['Breaking into tech', 'Standing out in the job market']);
    expect(page?.resources).toEqual([
      { title: 'Sign up', kind: 'form', url: 'https://forms.gle/abc' },
      { title: 'Speaker slides', kind: 'slides', url: 'https://cdn.test/files/mtp/slides.pdf' },
    ]);
    expect(page?.speakers.map((speaker) => speaker.name)).toEqual(['Ana Ruiz', 'Sam Lee']);
  });

  it('shows only guests as speakers, and where they come from once there are two or more', () => {
    expect(page?.speakers).toHaveLength(2);
    expect(page?.speakersFrom.map((company) => company.name)).toEqual(['Stripe', 'RBC']);
    const solo = toEventPage(eventRow({ event_hosts: eventRow().event_hosts.slice(0, 1) }), URLS);
    expect(solo?.speakersFrom).toEqual([]);
  });

  it('links to the latest earlier event as last time, never a later one', () => {
    expect(page?.lastTime).toEqual({ slug: 'meet-the-pros-2025', title: 'Meet the Pros', date: '2025-11-20' });
    expect(toEventPage(eventRow({ event_related: [] }), URLS)?.lastTime).toBeNull();
  });

  it('uses the colours picked, and the LCS default for one left empty', () => {
    expect(page?.palette).toEqual({ primary: { colour: '#ff9770', text: 'dark' }, secondary: { colour: 'var(--pink)', text: 'dark' } });
  });

  it('reads an online event by its meeting link', () => {
    const online = toEventPage(
      eventRow({ format: 'online', building_code: null, room: null, meeting_url: 'https://us02web.zoom.us/j/123' }),
      URLS,
    );
    expect(online?.place).toEqual({ kind: 'online', meetingUrl: 'https://us02web.zoom.us/j/123', platform: 'zoom' });
    expect(toEventPage(eventRow({ format: 'online', building_code: null, room: null }), URLS)?.place).toEqual({
      kind: 'online',
      meetingUrl: null,
      platform: null,
    });
  });

  it.each([
    ['no title', { title: '' }],
    ['a kind it does not know', { category: 'party' }],
    ['a highlight it does not know', { highlights: ['pizza'] }],
  ])('is null with %s', (_, broken) => {
    expect(toEventPage(eventRow(broken), URLS)).toBeNull();
  });
});

describe('platformOf', () => {
  it.each([
    ['https://zoom.us/j/1', 'zoom'],
    ['https://laurier.zoom.us/j/1', 'zoom'],
    ['https://meet.google.com/abc-defg-hij', 'meet'],
    ['https://discord.gg/lcs', 'other'],
  ])('reads %s as %s', (url, platform) => {
    expect(platformOf(url)).toBe(platform);
  });
});

describe('an event colour', () => {
  it('has text that reads on it', () => {
    expect(textOn('#ffd670')).toBe('dark');
    expect(textOn('#0b5cff')).toBe('light');
    expect(pageColour('#0B5CFF', 'yellow')).toEqual({ colour: '#0b5cff', text: 'light' });
  });
});

describe('countdown', () => {
  it.each([
    ['2026-11-19', { kind: 'today' }],
    ['2026-11-20', { kind: 'days', days: 1 }],
    ['2026-12-01', { kind: 'days', days: 12 }],
    ['2026-11-18', { kind: 'past' }],
  ])('counts to %s', (date, expected) => {
    expect(countdown(date, '2026-11-19')).toEqual(expected);
  });
});
