import { describe, expect, it } from 'vitest';
import { countdown, pageColour, photoSection, platformOf, textOn, toEventPage } from '../../src/lib/event-page';
import { eventRow, photoRow, URLS } from '../fixtures/event-page';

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

  it('keeps the description as typed, and as safe HTML for the page', () => {
    expect(page?.description).toBe('Bring **questions**.');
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

  it('links to the latest earlier event as last time, never a later one, with only its chosen photos in order', () => {
    expect(page?.lastTime).toMatchObject({ slug: 'meet-the-pros-2025', title: 'Meet the Pros', date: '2025-11-20' });
    expect(page?.lastTime?.photos.map((photo) => photo.url)).toEqual(
      ['a', 'b', 'c', 'd'].map((name) => `https://cdn.test/photos/mtp25/${name}.jpg`),
    );
    expect(toEventPage(eventRow({ event_related: [] }), URLS)?.lastTime).toBeNull();
  });

  it('uses the colours picked, and the LCS default for one left empty', () => {
    expect(page?.palette).toEqual({
      primary: { colour: '#ff9770', text: 'dark' },
      secondary: { colour: 'var(--pink)', text: 'dark' },
      onDark: '#ff9770',
    });
  });

  it('picks a colour that reads on the dark page for accents, falling back to LCS yellow', () => {
    const dark = toEventPage(eventRow({ primary_colour: '#0b2d6b', secondary_colour: '#3a0b5c' }), URLS);
    expect(dark?.palette.onDark).toBe('var(--yellow)');
    const second = toEventPage(eventRow({ primary_colour: '#0b2d6b', secondary_colour: '#b1e0ff' }), URLS);
    expect(second?.palette.onDark).toBe('#b1e0ff');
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

describe("a speaker's company", () => {
  it('has its wide logo for the speaker card, or its round one when it has no wide one', () => {
    const [ana, sam] = toEventPage(eventRow(), URLS)?.speakers ?? [];
    expect(ana?.company).toMatchObject({ logoUrl: 'https://cdn.test/logos/stripe.png', wideLogoUrl: 'https://cdn.test/logos/stripe-wide.png' });
    expect(sam?.company).toMatchObject({ logoUrl: 'https://cdn.test/logos/rbc.png', wideLogoUrl: 'https://cdn.test/logos/rbc.png' });
  });
});

describe('photoSection', () => {
  // Five chosen photos, out of order, so the test shows they're put in order.
  const OWN = [
    photoRow('mtp26/e.jpg', 4),
    photoRow('mtp26/b.jpg', 1),
    photoRow('mtp26/a.jpg', 0, { alt: 'Doors open' }),
    photoRow('mtp26/d.jpg', 3),
    photoRow('mtp26/c.jpg', 2),
  ];

  it("shows the event's own chosen photos once it has happened: the first three, and how many there are", () => {
    const event = toEventPage(eventRow({ photos: OWN }), URLS);
    if (!event) throw new Error('The test event could not be read.');

    expect(photoSection(event, '2026-11-20')).toEqual({
      kind: 'this',
      slug: 'meet-the-pros-2026',
      title: 'Meet the Pros',
      date: '2026-11-19',
      preview: [
        { url: 'https://cdn.test/photos/mtp26/a.jpg', alt: 'Doors open', width: 1600, height: 1200 },
        { url: 'https://cdn.test/photos/mtp26/b.jpg', alt: 'A photo from Meet the Pros', width: 1600, height: 1200 },
        { url: 'https://cdn.test/photos/mtp26/c.jpg', alt: 'A photo from Meet the Pros', width: 1600, height: 1200 },
      ],
      count: 5,
    });
  });

  it('counts only the photos chosen for the page', () => {
    const event = toEventPage(eventRow({ photos: [photoRow('a.jpg', 0), photoRow('b.jpg', 1, { on_event_page: false })] }), URLS);
    if (!event) throw new Error('The test event could not be read.');

    expect(photoSection(event, '2026-11-20')).toMatchObject({ kind: 'this', count: 1 });
  });

  it("shows last time's photos before the event, or when it has none of its own", () => {
    const before = toEventPage(eventRow({ photos: OWN }), URLS);
    const noneOfItsOwn = toEventPage(eventRow(), URLS);
    if (!before || !noneOfItsOwn) throw new Error('The test events could not be read.');

    expect(photoSection(before, '2026-11-12')).toMatchObject({ kind: 'last', slug: 'meet-the-pros-2025', count: 4 });
    expect(photoSection(noneOfItsOwn, '2026-11-20')).toMatchObject({ kind: 'last', slug: 'meet-the-pros-2025' });
  });

  it('shows no photos when last time has none either', () => {
    const related = [{ sort_order: 0, related: { slug: 'mtp-2025', title: 'Meet the Pros', date: '2025-11-20', photos: [] } }];
    const event = toEventPage(eventRow({ event_related: related }), URLS);
    if (!event) throw new Error('The test event could not be read.');

    expect(event.lastTime).not.toBeNull();
    expect(photoSection(event, '2026-11-20')).toBeNull();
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
