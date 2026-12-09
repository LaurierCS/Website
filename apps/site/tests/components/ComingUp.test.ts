import {
  getAllByRole,
  getAllByText,
  getByRole,
  getByText,
  queryAllByText,
  queryByRole,
} from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import ComingUp from '../../src/components/events/ComingUp.astro';
import type { ClubEvent } from '../../src/lib/club-events';

const event = (id: string, title: string, date: string, extra: Partial<ClubEvent> = {}): ClubEvent => ({
  id,
  slug: `${id}-2026`,
  title,
  date,
  time: '18:00',
  location: 'BA201',
  photoUrl: null,
  ...extra,
});

const past = event('mtp', 'Meet the Professionals', '2026-11-12');
const upcoming = [
  event('study', 'Study n Chill', '2026-11-26'),
  event('games', 'Game Night', '2026-11-28', { time: null, location: null }),
  event('review', 'CP312 Final Review', '2026-12-03'),
  event('social', 'Holiday Social', '2026-12-10'),
];

/** "Coming up" as a visitor's browser gets it. */
async function renderComingUp(next: readonly ClubEvent[]): Promise<HTMLElement> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(ComingUp, {
    props: { events: [past, ...next], upcoming: next, today: '2026-11-23' },
  });
  return new JSDOM(html).window.document.body;
}

describe('ComingUp', () => {
  it('shows the next three events as tickets, soonest first', async () => {
    const page = await renderComingUp(upcoming);
    const tickets = getAllByRole(getByRole(page, 'list', { name: 'Next events' }), 'heading');
    const titles = tickets.map((ticket) => ticket.textContent);
    expect(titles).toEqual(['Study n Chill', 'Game Night', 'CP312 Final Review']);
  });

  it("opens each event's own page from its ticket", async () => {
    const tickets = getByRole(await renderComingUp(upcoming), 'list', { name: 'Next events' });
    expect(getByRole(tickets, 'link', { name: 'Study n Chill' }).getAttribute('href')).toBe('/events/study-2026');
  });

  it('stamps only the soonest ticket "Next up"; the others are tagged "Upcoming"', async () => {
    const page = await renderComingUp(upcoming);
    const next = page.querySelector<HTMLElement>('#event-study');
    if (!next) throw new Error('The first ticket is missing.');
    expect(getAllByText(next, 'Next up').length).toBeGreaterThan(0);
    expect(queryAllByText(next, 'Upcoming')).toEqual([]);
    expect(getAllByText(getByRole(page, 'list', { name: 'Next events' }), 'Upcoming').length).toBeGreaterThanOrEqual(2);
  });

  it('has Krill, holding the stamp, running the ticket booth', async () => {
    const page = await renderComingUp(upcoming);
    expect(page.querySelector('[data-booth-krill] img')?.getAttribute('src')).toContain('krill-stamp');
  });

  it('says TBA when the time or room is not known yet', async () => {
    const tickets = getByRole(await renderComingUp(upcoming), 'list', { name: 'Next events' });
    expect(getByText(tickets, 'Time TBA')).toBeDefined();
    expect(getByText(tickets, 'Location TBA')).toBeDefined();
  });

  it('links each ticketed day on the calendar to its ticket', async () => {
    const page = await renderComingUp(upcoming);
    const day = getByRole(page, 'link', { name: '26: Study n Chill' });
    expect(day.getAttribute('href')).toBe('#event-study');
    expect(page.querySelector('#event-study')).not.toBeNull();
  });

  it("lets past days and days later than the pile reprint their event's ticket", async () => {
    const page = await renderComingUp(upcoming);
    const pastDay = getByRole(page, 'button', { name: '12: Meet the Professionals (past event), print its ticket' });
    const laterDay = getByRole(page, 'button', { name: '10: Holiday Social (later event), print its ticket' });
    expect(pastDay.getAttribute('aria-pressed')).toBe('false');
    expect(laterDay.dataset.reprintDay).toBe('social');
  });

  it('has each reprint ready: a used Past stub for a past event, an Upcoming one for a later event', async () => {
    const page = await renderComingUp(upcoming);
    // Copied into the page's document, as the booth does: a template's own contents have no window to query in.
    const reprint = (id: string): HTMLElement => {
      const template = page.querySelector<HTMLTemplateElement>(`template[data-reprint="${id}"]`);
      if (!template) throw new Error(`The reprint of ${id} is missing.`);
      const ticket = page.ownerDocument.createElement('div');
      ticket.append(page.ownerDocument.importNode(template.content, true));
      return ticket;
    };
    const pastLink = getByRole(reprint('mtp'), 'link', { name: 'Meet the Professionals' });
    expect(pastLink.getAttribute('href')).toBe('/events/mtp-2026');
    expect(getAllByText(reprint('mtp'), 'Past').length).toBeGreaterThan(0);
    expect(getAllByText(reprint('social'), 'Upcoming').length).toBeGreaterThan(0);
    expect(page.querySelector('template[data-reprint="study"]')).toBeNull();
  });

  it('leaves past days plain when there is no pile to reprint onto', async () => {
    expect(queryByRole(await renderComingUp([]), 'button', { name: /Meet the Professionals/ })).toBeNull();
  });

  it('shows a note instead of tickets when nothing is coming up', async () => {
    const page = await renderComingUp([]);
    expect(queryByRole(page, 'list', { name: 'Next events' })).toBeNull();
    expect(getByText(page, 'Nothing on the calendar yet.')).toBeDefined();
  });
});

describe('the ticket archive', () => {
  it('lists every event, past ones too, each opening its page', async () => {
    const page = await renderComingUp(upcoming);
    const archive = page.querySelector('dialog#ticket-archive');
    if (!archive) throw new Error('The archive is missing.');

    expect(getByRole(page, 'button', { name: /All events/ }).textContent).toContain('5');
    const links = [...archive.querySelectorAll('h3 a')].map((link) => link.getAttribute('href'));
    expect(links).toEqual(['/events/study-2026', '/events/games-2026', '/events/review-2026', '/events/social-2026', '/events/mtp-2026']);
    expect(archive.querySelectorAll('[data-event]')).toHaveLength(0);
  });
});
