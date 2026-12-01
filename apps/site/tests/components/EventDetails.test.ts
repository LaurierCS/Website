import { getAllByRole, getByRole, getByText, queryByRole } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import EventDetails from '../../src/components/event-page/EventDetails.astro';
import EventPageState from '../../src/components/event-page/EventPageState.astro';
import { EVENT_PAGE, PLATFORM_HINTS, POINTS_HEADINGS } from '../../src/content/event-page';
import { toEventPage } from '../../src/lib/event-page';
import { eventRow, photoRow, URLS } from '../fixtures/event-page';

/** An event's page as a visitor's browser gets it, on 2026-11-12. */
async function renderPage(overrides: Record<string, unknown> = {}): Promise<HTMLElement> {
  const event = toEventPage(eventRow(overrides), URLS);
  if (!event) throw new Error('The test event could not be read.');
  const container = await AstroContainer.create();
  const html = await container.renderToString(EventDetails, { props: { event, today: '2026-11-12' } });
  return new JSDOM(html).window.document.body;
}

describe('EventDetails', () => {
  it('names the event, its kind, how it runs and what to expect, and who it is with', async () => {
    const page = await renderPage();

    expect(getByRole(page, 'heading', { level: 1 }).textContent).toBe('Meet the Pros');
    const pills = getAllByRole(getByRole(page, 'list', { name: 'About this event' }), 'listitem').map((pill) => pill.textContent?.trim());
    expect(pills).toEqual(['Meet the Pros', EVENT_PAGE.streamed, 'Food', 'Speaker series']);
    expect(getByRole(page, 'link', { name: 'LWICS' }).getAttribute('href')).toBe('https://linktr.ee/LWiCS');
    expect(page.textContent).toContain(EVENT_PAGE.speakersFrom);
    expect(getByRole(page, 'link', { name: EVENT_PAGE.back }).getAttribute('href')).toBe('/#events');
  });

  it('gives the facts at a glance, how far away it is and the live stream', async () => {
    const glance = getByRole(await renderPage(), 'region', { name: EVENT_PAGE.atAGlance });

    expect(glance.textContent).toContain('Starts in 7 days');
    expect(glance.textContent).toContain('Thursday 19 November');
    expect(glance.textContent).toContain('7:30PM – 9:30PM');
    expect(glance.textContent).toContain('LH3094 · Lazaridis Hall');
    expect(glance.textContent).toContain('Business casual');
    expect(glance.textContent).toContain('2 speakers');
    expect(getByRole(glance, 'link', { name: new RegExp(EVENT_PAGE.watchLive) }).getAttribute('href')).toBe('https://youtube.com/live/abc');
  });

  it('adds the event to a calendar and shares it', async () => {
    const page = await renderPage();

    expect(getByRole(page, 'link', { name: EVENT_PAGE.addToCalendar }).getAttribute('href')).toBe('/events/meet-the-pros-2026/calendar.ics');
    expect(getByRole(page, 'button', { name: EVENT_PAGE.share })).toBeDefined();
  });

  it('asks people to scan in and shows how to get to the building at an in-person event', async () => {
    const page = await renderPage();

    expect(getByRole(page, 'region', { name: EVENT_PAGE.scanIn.title })).toBeDefined();
    const there = getByRole(page, 'region', { name: EVENT_PAGE.gettingThere });
    expect(there.textContent).toContain('Lazaridis Hall');
    expect(there.textContent).toContain('Room 3094');
    expect(getByRole(there, 'link', { name: EVENT_PAGE.openInMaps }).getAttribute('href')).toContain('google.com/maps/search');
    const map = there.querySelector('iframe');
    expect(map?.getAttribute('title')).toBe('Map of Lazaridis Hall');
    expect(map?.getAttribute('loading')).toBe('lazy');
  });

  it('shows how to join an online event instead, with its platform', async () => {
    const page = await renderPage({ format: 'online', building_code: null, room: null, meeting_url: 'https://meet.google.com/abc' });

    expect(queryByRole(page, 'region', { name: EVENT_PAGE.scanIn.title })).toBeNull();
    expect(queryByRole(page, 'region', { name: EVENT_PAGE.gettingThere })).toBeNull();
    const join = getByRole(page, 'region', { name: EVENT_PAGE.joinOnline });
    expect(getByRole(join, 'link', { name: 'Join on Google Meet' }).getAttribute('href')).toBe('https://meet.google.com/abc');
    expect(join.textContent).toContain(PLATFORM_HINTS.meet);
  });

  it('says the link is coming when an online event has none yet', async () => {
    const page = await renderPage({ format: 'online', building_code: null, room: null, meeting_url: null });

    const join = getByRole(page, 'region', { name: EVENT_PAGE.joinOnline });
    expect(join.textContent).toContain(EVENT_PAGE.joinLinkSoon);
    expect(queryByRole(join, 'link')).toBeNull();
  });

  it('lists the speakers, topics, resources and how the last one went', async () => {
    const page = await renderPage();

    const speakers = getByRole(page, 'region', { name: EVENT_PAGE.speakers });
    expect(getAllByRole(speakers, 'heading', { level: 3 }).map((name) => name.textContent)).toEqual(['Ana Ruiz', 'Sam Lee']);
    expect(getByRole(speakers, 'link', { name: EVENT_PAGE.linkedIn('Ana Ruiz') }).getAttribute('href')).toBe('https://linkedin.com/in/ana');
    expect(getByRole(page, 'region', { name: POINTS_HEADINGS.meet_the_pros }).textContent).toContain('Breaking into tech');
    expect(getByRole(page, 'link', { name: /Speaker slides/ }).getAttribute('href')).toBe('https://cdn.test/files/mtp/slides.pdf');
    const last = getByRole(page, 'region', { name: EVENT_PAGE.lastTime });
    expect(getByRole(last, 'link', { name: 'Meet the Pros, Nov 20, 2025' }).getAttribute('href')).toBe('/events/meet-the-pros-2025');
    expect(getAllByRole(last, 'button', { name: /^Open bigger/ })).toHaveLength(3);
    expect(getByRole(last, 'link', { name: EVENT_PAGE.seeAllPhotos(4) }).getAttribute('href')).toBe('/events/meet-the-pros-2025/photos');
  });

  it('leaves out the lists an event has nothing in', async () => {
    const page = await renderPage({ event_topics: [], event_hosts: [], event_documents: [], event_related: [], event_partners: [] });

    for (const name of [POINTS_HEADINGS.meet_the_pros, EVENT_PAGE.speakers, EVENT_PAGE.resources, EVENT_PAGE.lastTime]) {
      expect(queryByRole(page, 'region', { name })).toBeNull();
    }
    expect(page.textContent).not.toContain(EVENT_PAGE.partners);
    expect(page.textContent).not.toContain(EVENT_PAGE.speakersFrom);
  });

  it("shows the night's own photos once it has happened", async () => {
    const event = toEventPage(eventRow({ photos: [photoRow('mtp26/a.jpg', 0, { alt: 'Doors open' })] }), URLS);
    if (!event) throw new Error('The test event could not be read.');
    const container = await AstroContainer.create();
    const page = new JSDOM(await container.renderToString(EventDetails, { props: { event, today: '2026-11-20' } })).window.document.body;

    const photos = getByRole(page, 'region', { name: EVENT_PAGE.photosFromTheNight });
    expect(getByRole(photos, 'button', { name: 'Open bigger: Doors open' })).toBeDefined();
    expect(getByRole(photos, 'link', { name: EVENT_PAGE.seeAllPhotos(1) }).getAttribute('href')).toBe('/events/meet-the-pros-2026/photos');
    expect(queryByRole(page, 'region', { name: EVENT_PAGE.lastTime })).toBeNull();
  });

  it('shows a card in its colour with the day, title and place when there is no poster', async () => {
    const page = await renderPage({ poster_path: null });

    expect(queryByRole(page, 'img', { name: /Poster/ })).toBeNull();
    expect(getByText(page, 'Nov 19, 2026')).toBeDefined();
  });
});

describe('EventPageState', () => {
  async function renderState(state: 'not-found' | 'failed'): Promise<HTMLElement> {
    const container = await AstroContainer.create();
    return new JSDOM(await container.renderToString(EventPageState, { props: { state } })).window.document.body;
  }

  it('says there is no such event, with a way back', async () => {
    const page = await renderState('not-found');
    expect(getByRole(page, 'heading', { name: EVENT_PAGE.notFound.title })).toBeDefined();
    expect(queryByRole(page, 'alert')).toBeNull();
    expect(getByRole(page, 'link', { name: EVENT_PAGE.backHome }).getAttribute('href')).toBe('/#events');
  });

  it('says a failure is a failure, never a missing event', async () => {
    const page = await renderState('failed');
    expect(getByRole(page, 'alert').textContent).toContain(EVENT_PAGE.failed.title);
  });
});
