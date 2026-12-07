import { getByRole, getByText, queryByRole, queryByText, within } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import DesktopHero from '../../src/components/desktop/DesktopHero.astro';
import { DESKTOP } from '../../src/content/desktop';
import { HERO } from '../../src/content/home';
import type { ClubEvent } from '../../src/lib/club-events';
import type { Stroke } from '../../src/lib/doodles';
import type { HomeSettings } from '../../src/lib/home-settings';
import { PAGE_LINKS, socialLink } from '../../src/lib/site';

const NEXT: ClubEvent = {
  id: 'game-night',
  slug: 'game-night-2026',
  title: 'Game Night',
  date: '2026-11-28',
  time: '18:00',
  location: 'BA201',
  photoUrl: null,
};

const SETTINGS: HomeSettings = {
  drawingOn: true,
  stickyLines: ['Go to Game Night', 'Update my resume'],
  roomPosterUrl: null,
};
const STROKES: readonly Stroke[] = [
  { id: 1, tool: 'brush', color: 'pink', size: 6, points: [100, 800, 400, 700] },
  { id: 2, tool: 'eraser', color: null, size: 12, points: [500, 500] },
];

type Props = Readonly<{ nextEvent: ClubEvent | undefined; settings: HomeSettings; strokes: readonly Stroke[] }>;

/** The desktop as a visitor's browser gets it. */
async function renderDesktop(props: Partial<Props> = {}): Promise<HTMLElement> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(DesktopHero, {
    props: { nextEvent: NEXT, settings: SETTINGS, strokes: STROKES, ...props },
  });
  return new JSDOM(html).window.document.body;
}

describe('DesktopHero', () => {
  let page: HTMLElement;

  beforeAll(async () => {
    page = await renderDesktop();
  });

  it('opens with the club name as the heading', () => {
    expect(getByRole(page, 'heading', { level: 1, name: 'Welcome to Laurier Computing Society' })).toBeDefined();
  });

  it("runs the mascots' chat in the call window, with the whole description for screen readers", () => {
    const chat = page.querySelector<HTMLElement>('about-chat');
    if (!chat) throw new Error('The call window has no chat.');
    expect(within(chat).getByText(HERO.about.summary)).toBeDefined();
    expect(getByRole(page, 'img', { name: DESKTOP.call.camDescription })).toBeDefined();
  });

  it("opens the club's Discord from the call's message box", () => {
    const message = getByRole(page, 'link', { name: `${DESKTOP.call.message} ${DESKTOP.call.messageWhere}` });
    expect(message.getAttribute('href')).toBe(socialLink('discord').href);
  });

  it('puts the call controls in the picture, not in front of keyboards and screen readers as buttons', () => {
    expect(queryByRole(page, 'button', { name: DESKTOP.call.leave })).toBeNull();
    expect(getByText(page, DESKTOP.call.leave).closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('shows the soonest event, links to its page and adds it to a calendar', () => {
    expect(getByRole(page, 'link', { name: 'Game Night' }).getAttribute('href')).toBe('/events/game-night-2026');
    expect(getByText(page, 'Sat 6:00PM · BA201')).toBeDefined();
    const add = getByRole(page, 'link', { name: DESKTOP.nextUp.addToCalendar });
    expect(add.getAttribute('href')).toBe('/events/game-night-2026/calendar.ics');
    expect(add.getAttribute('download')).toBe('game-night-2026.ics');
  });

  it('says so when nothing is coming up, and points to the events', async () => {
    const empty = await renderDesktop({ nextEvent: undefined });
    expect(getByText(empty, DESKTOP.nextUp.nothing)).toBeDefined();
    expect(getByRole(empty, 'link', { name: DESKTOP.nextUp.allEvents.label }).getAttribute('href')).toBe('/#events');
  });

  it('draws every stroke on the Paint board, the eraser in the board colour', () => {
    const board = getByRole(page, 'img', { name: 'The LCS Paint board, with 2 strokes on it' });
    const paths = [...board.querySelectorAll('path')];
    expect(paths.map((path) => path.getAttribute('stroke'))).toEqual(['var(--color-pink)', 'var(--color-board)']);
  });

  it('says the board is empty when nothing is drawn', async () => {
    expect(getByText(await renderDesktop({ strokes: [] }), DESKTOP.paint.empty)).toBeDefined();
  });

  it('leaves the Paint window out while drawing is off', async () => {
    const off = await renderDesktop({ settings: { ...SETTINGS, drawingOn: false } });
    expect(queryByRole(off, 'img', { name: /LCS Paint board/ })).toBeNull();
  });

  it('runs the terminal in the poll spot, ending at a waiting prompt', () => {
    expect(getByText(page, `$ ${DESKTOP.terminal.lastCommand}`)).toBeDefined();
    expect(getByText(page, 'meet-the-pros').tagName).toBe('LI');
  });

  it("hangs the exec's poster on the crew-cam wall when one is chosen", async () => {
    const url = 'https://example.supabase.co/storage/v1/object/public/site-media/room-poster/abc.png';
    const chosen = await renderDesktop({ settings: { ...SETTINGS, roomPosterUrl: url } });
    expect(chosen.querySelector(`img[src="${url}"]`)).not.toBeNull();
    expect(page.querySelector(`img[src="${url}"]`)).toBeNull();
  });

  it('opens each folder and file at its page in a new tab, saying where it goes', () => {
    for (const icon of DESKTOP.icons) {
      const link = getByRole(page, 'link', { name: `${icon.label}, ${icon.where} (opens in a new tab)` });
      expect(link.getAttribute('href')).toBe(icon.href);
      expect(link.getAttribute('target')).toBe('_blank');
    }
  });

  it('opens about.txt in a Notepad window, with the club, its parts and a way to the team', () => {
    const open = getByRole(page, 'button', { name: DESKTOP.about.label });
    expect(open.getAttribute('aria-haspopup')).toBe('dialog');
    const notepad = page.querySelector<HTMLElement>(`dialog#${open.getAttribute('aria-controls')}`);
    if (!notepad) throw new Error('about.txt opens no window.');

    // The window is closed until about.txt is opened, so its contents are hidden from the accessibility tree.
    expect(within(notepad).getByRole('heading', { level: 2, name: DESKTOP.about.title, hidden: true })).toBeDefined();
    expect(within(notepad).getByText(DESKTOP.about.intro)).toBeDefined();
    for (const part of DESKTOP.about.parts) {
      expect(within(notepad).getByRole('heading', { level: 3, name: part.heading, hidden: true })).toBeDefined();
    }
    const team = within(notepad).getByRole('link', { name: DESKTOP.about.teamLink.command, hidden: true });
    expect(team.getAttribute('href')).toBe(DESKTOP.about.teamLink.href);
    // The window opens with focus on it, so Enter follows it, as the hint beside it says.
    expect(team.hasAttribute('autofocus')).toBe(true);
    expect(within(notepad).getByRole('button', { name: DESKTOP.about.close, hidden: true })).toBeDefined();
  });

  it("sticks the execs' to-do lines on the desktop", () => {
    expect(getByText(page, DESKTOP.stickyHeading)).toBeDefined();
    expect(getByText(page, 'Update my resume').tagName).toBe('LI');
  });

  it('leaves the sticky note off when there are no lines', async () => {
    const bare = await renderDesktop({ settings: { ...SETTINGS, stickyLines: [] } });
    expect(queryByText(bare, DESKTOP.stickyHeading)).toBeNull();
  });

  it("docks a tile for each of the home page's sections", () => {
    const dock = getByRole(page, 'navigation', { name: 'Home page sections' });
    const links = within(dock).getAllByRole('link');
    expect(links.map((link) => [link.textContent?.trim(), link.getAttribute('href')])).toEqual(
      PAGE_LINKS.map((link) => [link.label, link.href]),
    );
  });
});
