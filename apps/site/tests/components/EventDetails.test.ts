import { getAllByRole, getByRole, getByText, queryByRole } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import EventDetails from '../../src/components/event-page/EventDetails.astro';
import EventPageState from '../../src/components/event-page/EventPageState.astro';
import { EVENT_PAGE } from '../../src/content/event-page';
import { toEventPage } from '../../src/lib/event-page';
import { eventRow, URLS } from '../fixtures/event-page';

/** An event's page as a visitor's browser gets it, on 2026-11-12. */
async function renderPage(overrides: Record<string, unknown> = {}): Promise<HTMLElement> {
  const event = toEventPage(eventRow(overrides), URLS);
  if (!event) throw new Error('The test event could not be read.');
  const container = await AstroContainer.create();
  const html = await container.renderToString(EventDetails, { props: { event, today: '2026-11-12' } });
  return new JSDOM(html).window.document.body;
}

describe('EventDetails', () => {
  it('names the event, its kind and highlights, and who it is run with', async () => {
    const page = await renderPage();

    expect(getByRole(page, 'heading', { level: 1 }).textContent).toBe('Meet the Pros');
    const pills = getAllByRole(getByRole(page, 'list', { name: 'About this event' }), 'listitem').map((pill) => pill.textContent?.trim());
    expect(pills).toEqual(['Meet the Pros', 'Food', 'Speaker series']);
    expect(getByText(page, 'LWICS')).toBeDefined();
  });

  it('gives the facts at a glance, how far away it is and the live stream', async () => {
    const glance = getByRole(await renderPage(), 'region', { name: EVENT_PAGE.atAGlance });

    expect(glance.textContent).toContain('In 7 days');
    expect(glance.textContent).toContain('Thu, Nov 19, 2026 · 7:30PM – 9:30PM');
    expect(glance.textContent).toContain('Lazaridis Hall, room 3094');
    expect(glance.textContent).toContain('Business casual');
    expect(getByRole(glance, 'link', { name: EVENT_PAGE.watchLive }).getAttribute('href')).toBe('https://youtube.com/live/abc');
  });

  it('asks people to scan in at an in-person event, and shows how to join an online one instead', async () => {
    const inPerson = await renderPage();
    expect(getByRole(inPerson, 'region', { name: EVENT_PAGE.scanIn.title })).toBeDefined();

    const online = await renderPage({ format: 'online', building_code: null, room: null, meeting_url: 'https://meet.google.com/abc' });
    expect(queryByRole(online, 'region', { name: EVENT_PAGE.scanIn.title })).toBeNull();
    expect(getByRole(online, 'link', { name: 'Join on Google Meet' }).getAttribute('href')).toBe('https://meet.google.com/abc');
  });

  it('lists the speakers with where they are from, the resources and last time', async () => {
    const page = await renderPage();

    const speakers = getByRole(page, 'region', { name: EVENT_PAGE.speakers });
    expect(getByRole(speakers, 'link', { name: 'Ana Ruiz' }).getAttribute('href')).toBe('https://linkedin.com/in/ana');
    expect(speakers.textContent).toContain(EVENT_PAGE.speakersFrom);
    expect(getByRole(page, 'link', { name: /Speaker slides/ }).getAttribute('href')).toBe('https://cdn.test/files/mtp/slides.pdf');
    expect(getByRole(page, 'link', { name: /Meet the Pros · Nov 20, 2025/ }).getAttribute('href')).toBe('/events/meet-the-pros-2025');
  });

  it('leaves out the lists an event has nothing in', async () => {
    const page = await renderPage({ event_topics: [], event_hosts: [], event_documents: [], event_related: [], event_partners: [] });

    for (const name of [EVENT_PAGE.topics, EVENT_PAGE.speakers, EVENT_PAGE.resources, EVENT_PAGE.lastTime]) {
      expect(queryByRole(page, 'region', { name })).toBeNull();
    }
    expect(page.textContent).not.toContain(EVENT_PAGE.partners);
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
