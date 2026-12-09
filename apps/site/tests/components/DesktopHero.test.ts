import {
  getAllByRole,
  getAllByText,
  getByRole,
  getByText,
  queryByRole,
  queryByText,
  within,
} from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import DesktopHero from '../../src/components/desktop/DesktopHero.astro';
import { ARCADE } from '../../src/content/arcade';
import { DESKTOP } from '../../src/content/desktop';
import { type Folder, FOLDER_WINDOW, FOLDERS } from '../../src/content/folders';
import { HERO } from '../../src/content/home';
import type { ClubEvent } from '../../src/lib/club-events';
import type { DesktopWindow } from '../../src/lib/desktop-windows';
import type { Stroke } from '../../src/lib/doodles';
import { GAME_IDS } from '../../src/lib/games/game';
import type { DesktopLink } from '../../src/lib/hero-api';
import type { HomeSettings } from '../../src/lib/home-settings';
import type { Poll } from '../../src/lib/poll';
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

const LINK: DesktopLink = {
  endpoint: 'https://example.supabase.co/functions/v1/hero',
  supabaseUrl: 'https://example.supabase.co',
  anonKey: 'anon-key',
};

const POLL: Poll = {
  id: '7d1f6c1e-0b5a-4c8e-9a51-2f4a8f1e9b10',
  question: 'What should the next workshop be?',
  closesAt: '2099-01-09T04:59:59.999Z',
  options: [
    { id: '1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b', position: 1, label: 'Git, the basics', votes: 3 },
    { id: '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b', position: 2, label: 'Resume review', votes: 1 },
  ],
};

type Props = Readonly<{
  nextEvent: ClubEvent | undefined;
  settings: HomeSettings;
  strokes: readonly Stroke[];
  poll: Poll | null;
  link: DesktopLink;
}>;

/** The desktop as a visitor's browser gets it. */
async function renderDesktop(props: Partial<Props> = {}): Promise<HTMLElement> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(DesktopHero, {
    props: { nextEvent: NEXT, settings: SETTINGS, strokes: STROKES, poll: null, link: LINK, ...props },
  });
  return new JSDOM(html).window.document.body;
}

/** The big window `id` on the rendered desktop, opened the way the page opens it, so its insides can be found. */
function openWindow(page: HTMLElement, id: DesktopWindow): HTMLElement {
  const dialog = page.querySelector<HTMLDialogElement>(`dialog[data-window="${id}"]`);
  if (!dialog) throw new Error(`The desktop has no ${id} window.`);
  dialog.setAttribute('open', '');
  return dialog;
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

  it("opens about.txt from the end of the chat's first message, out of the Tab order like the chat", () => {
    const link = getByText(page, DESKTOP.call.aboutLink);
    expect(link.closest('li')?.dataset.by).toBe('doug');
    expect(link.dataset.openWindow).toBe('about');
    expect(link.getAttribute('tabindex')).toBe('-1');
  });

  it('has a welcome notification for a first visit, with a way to dismiss it', () => {
    const toast = page.querySelector<HTMLElement>('welcome-toast');
    if (!toast) throw new Error('The welcome notification is missing.');
    expect(within(toast).getByText(DESKTOP.welcome.body)).toBeDefined();
    expect(within(toast).getByRole('button', { name: DESKTOP.welcome.close, hidden: true })).toBeDefined();
  });

  it("opens the club's Discord from the call's message box", () => {
    const message = getByRole(page, 'link', { name: DESKTOP.call.message });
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
    const board = getByRole(openWindow(page, 'doodle'), 'img', { name: 'The LCS Paint board, with 2 strokes on it' });
    const paths = [...board.querySelectorAll('path')];
    expect(paths.map((path) => path.getAttribute('stroke'))).toEqual(['var(--color-pink)', 'var(--color-board)']);
  });

  it('says the board is empty when nothing is drawn', async () => {
    expect(getByText(await renderDesktop({ strokes: [] }), DESKTOP.paint.empty)).toBeDefined();
  });

  it('leaves doodle.exe and its Paint window out while drawing is off', async () => {
    const off = await renderDesktop({ settings: { ...SETTINGS, drawingOn: false } });
    expect(off.querySelector('dialog[data-window="doodle"]')).toBeNull();
    expect(queryByRole(off, 'button', { name: DESKTOP.doodle.label })).toBeNull();
  });

  it('puts doodle.exe on the desktop, opening LCS Paint in its own window', () => {
    const doodle = getByRole(page, 'button', { name: DESKTOP.doodle.label });
    expect(doodle.dataset.openWindow).toBe('doodle');
    expect(doodle.getAttribute('aria-haspopup')).toBe('dialog');
    const paint = openWindow(page, 'doodle');
    expect(within(paint).getByRole('heading', { name: DESKTOP.paint.fileName })).toBeDefined();
    expect(within(paint).getByRole('button', { name: DESKTOP.windowButtons.minimize })).toBeDefined();
  });

  it("holds the games in arcade.exe, a cartridge each, the first picked and ready to start", () => {
    const games = getByRole(page, 'group', { name: ARCADE.cartridgesLabel });
    const cartridges = within(games).getAllByRole('button');
    expect(cartridges.map((cartridge) => cartridge.getAttribute('aria-label'))).toEqual(
      GAME_IDS.map((game) => ARCADE.games[game].name),
    );
    expect(cartridges[0]?.getAttribute('aria-pressed')).toBe('true');
    const start = getByRole(page, 'button', { name: ARCADE.start });
    expect(start.dataset.openWindow).toBe('game');
    expect(start.dataset.game).toBe(GAME_IDS[0]);
    expect(openWindow(page, 'game').querySelector('arcade-screen canvas')).not.toBeNull();
  });

  it('sets the home windows out as the desktop first looks: the call on top, the rest along the bottom', () => {
    expect(page.querySelector<HTMLElement>('[data-layout]')?.dataset.call).toBe('top');
    expect(page.querySelector<HTMLElement>('[data-home="call"]')?.dataset.place).toBe('top');
    const smalls = ['arcade', 'poll', 'next'].map((id) => page.querySelector<HTMLElement>(`[data-home="${id}"]`));
    expect(smalls.map((home) => home?.dataset.spot)).toEqual(['c', 'd', 'e']);
    const boxes = [...page.querySelectorAll<HTMLElement>('[data-spot-box]')];
    expect(boxes.map((box) => box.dataset.spotBox)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(page.querySelector('section')?.hasAttribute('data-desktop-windows')).toBe(true);
  });

  it('gives each home window a close and a minimize dot, and a title bar that moves it', () => {
    const homes = [...page.querySelectorAll<HTMLElement>('[data-home]')];
    expect(homes).toHaveLength(4);
    for (const home of homes) {
      const label = home.querySelector('[data-drag-handle]')?.getAttribute('aria-label') ?? '';
      const name = label.replace(`, ${DESKTOP.windowButtons.move}`, '');
      expect(label).toBe(`${name}, ${DESKTOP.windowButtons.move}`);
      const close = within(home).getByRole('button', { name: `${DESKTOP.windowButtons.close} ${name}` });
      const minimize = within(home).getByRole('button', { name: `${DESKTOP.windowButtons.minimize} ${name}` });
      expect(close.hasAttribute('data-home-close')).toBe(true);
      expect(minimize.hasAttribute('data-home-minimize')).toBe(true);
    }
  });

  it("hangs the next event's poster beside its week, marking the event's day", async () => {
    const poster = 'https://example.supabase.co/storage/v1/object/public/site-media/posters/game-night.png';
    const withPoster = await renderDesktop({ nextEvent: { ...NEXT, photoUrl: poster } });
    const [image] = getAllByRole(withPoster, 'img', { name: `${DESKTOP.nextUp.poster} Game Night` });
    expect(image?.getAttribute('src')).toBe(poster);
    const week = getByRole(page, 'list', { name: DESKTOP.nextUp.week });
    const days = within(week).getAllByRole('listitem');
    const numbers = days.map((day) => day.textContent?.replace(/\D/g, ''));
    expect(numbers).toEqual(['22', '23', '24', '25', '26', '27', '28']);
    expect(days.find((day) => day.getAttribute('aria-current') === 'date')?.textContent).toContain('28');
  });

  it('keeps a whole-poster view of next-up.ics for beside a standing call, opening the event', async () => {
    const poster = 'https://example.supabase.co/storage/v1/object/public/site-media/posters/game-night.png';
    const withPoster = await renderDesktop({ nextEvent: { ...NEXT, photoUrl: poster } });
    const view = withPoster.querySelector<HTMLElement>('[data-poster-view]');
    if (!view) throw new Error('next-up.ics has no poster view.');
    // Shown only while the window is tall; the week view steps aside then.
    expect(view.className).toContain('desk:tall:flex');
    expect(within(view).getByRole('img').getAttribute('src')).toBe(poster);
    expect(within(view).getByRole('img').closest('a')?.getAttribute('href')).toBe('/events/game-night-2026');
    expect(within(view).getByRole('link', { name: DESKTOP.nextUp.addToCalendar }).getAttribute('download')).toBe(
      'game-night-2026.ics',
    );
    expect(page.querySelector('[data-poster-view]')).toBeNull();
  });

  it('builds the handheld arcade.exe turns into, with each game in its slot and on its screen', () => {
    const arcade = page.querySelector<HTMLElement>('arcade-cabinet');
    expect(arcade?.dataset.game).toBe(GAME_IDS[0]);
    for (const game of GAME_IDS) expect(getAllByText(page, ARCADE.games[game].name).length).toBeGreaterThan(0);
    const key = page.querySelector('[data-pocket-start]');
    expect(key?.getAttribute('aria-hidden')).toBe('true');
    expect(key?.textContent).toContain(ARCADE.pocket.start);
  });

  it('runs the terminal in the poll spot while no poll is open, ending at a waiting prompt', () => {
    expect(getByText(page, `$ ${DESKTOP.terminal.lastCommand}`)).toBeDefined();
    expect(getByText(page, 'meet-the-pros').tagName).toBe('LI');
    expect(page.querySelector('poll-window')).toBeNull();
  });

  it('asks the open poll in place of the terminal, waiting for a pick', async () => {
    const asking = await renderDesktop({ poll: POLL });
    const poll = asking.querySelector<HTMLElement>('poll-window');
    if (!poll) throw new Error('The open poll is missing.');
    expect(poll.dataset.stage).toBe('pick');
    expect(within(poll).getByText(POLL.question)).toBeDefined();
    const options = [...poll.querySelectorAll<HTMLElement>('[data-option]')];
    expect(options.map((option) => option.dataset.optionId)).toEqual(POLL.options.map((option) => option.id));
    expect(within(poll).getByRole('button', { name: DESKTOP.poll.submit })).toHaveProperty('disabled', true);
    expect(options[0]?.getAttribute('style')).toBe('--share: 75%');
    expect(within(poll).getByText('4 votes · closes Jan 8')).toBeDefined();
    // Only on desktop, while waiting for a pick and where the window is wide enough (all three are CSS).
    expect(within(poll).getByText(`· ${DESKTOP.poll.pickHint}`).className).toContain(
      'desk:group-data-[stage=pick]/poll:@min-[20rem]/poll:inline',
    );
    // Vote stays on the count's row, on the right.
    const footerRow = within(poll).getByRole('button', { name: DESKTOP.poll.submit }).parentElement;
    expect(footerRow?.className).toContain('justify-between');
    expect(footerRow?.className).not.toContain('flex-wrap');
    expect(queryByText(asking, `$ ${DESKTOP.terminal.lastCommand}`)).toBeNull();
  });

  it('lays four options out two by two where the poll is wide enough, and fewer one under another', async () => {
    const twoByTwo = '@min-[20rem]/poll:grid-cols-2';
    const list = (page: HTMLElement) => page.querySelector('poll-window ul')?.className ?? '';
    expect(list(await renderDesktop({ poll: POLL }))).not.toContain(twoByTwo);
    const more = [3, 4].map((position) => ({
      ...POLL.options[0],
      id: crypto.randomUUID(),
      position,
      label: `${position}`,
    }));
    expect(list(await renderDesktop({ poll: { ...POLL, options: [...POLL.options, ...more] } }))).toContain(twoByTwo);
  });

  it('tells the poll and the board where to send and listen', () => {
    const section = page.querySelector<HTMLElement>('[data-desktop-link]');
    expect(section?.dataset).toMatchObject({
      endpoint: LINK.endpoint,
      supabaseUrl: LINK.supabaseUrl,
      anonKey: LINK.anonKey,
    });
  });

  it("gives LCS Paint its tools, the shapes behind one button, and the palette's colours", () => {
    const doodle = openWindow(page, 'doodle');
    const tools = getByRole(doodle, 'group', { name: DESKTOP.paint.toolsLabel });
    for (const tool of ['pencil', 'brush', 'eraser', 'rectangle', 'circle', 'line', 'arrow'] as const) {
      expect(within(tools).getByRole('button', { name: DESKTOP.paint.tools[tool], hidden: true })).toBeDefined();
    }
    const shapes = within(tools).getByRole('button', { name: DESKTOP.paint.shapes });
    expect(shapes.getAttribute('aria-expanded')).toBe('false');
    const colours = getByRole(doodle, 'group', { name: DESKTOP.paint.colorsLabel });
    const swatches = within(colours).getAllByRole('button').filter((button) => button.dataset.color);
    expect(swatches.map((button) => button.dataset.color)).toEqual([
      'pink',
      'orange',
      'yellow',
      'blue',
      'sky',
      'white',
    ]);
  });

  it("hangs the exec's poster on the crew-cam wall when one is chosen", async () => {
    const url = 'https://example.supabase.co/storage/v1/object/public/site-media/room-poster/abc.png';
    const chosen = await renderDesktop({ settings: { ...SETTINGS, roomPosterUrl: url } });
    expect(chosen.querySelector(`img[src="${url}"]`)).not.toBeNull();
    expect(page.querySelector(`img[src="${url}"]`)).toBeNull();
  });

  it('lights the crew-cam room and plays its TV and arcade loops, still for anyone who wants less motion', () => {
    const lights = page.querySelector('[data-room-lights]');
    const posterLight = page.querySelector('[data-poster-light]');
    for (const light of [lights, posterLight]) expect(light?.classList.contains('animate-rainbow')).toBe(true);
    const loops = [...page.querySelectorAll('[data-screen-loop]')];
    expect(loops.map((loop) => [...loop.classList].find((name) => name.endsWith('-loop')))).toEqual([
      'animate-tv-loop',
      'animate-arcade-loop',
    ]);
    for (const moving of [lights, posterLight, ...loops]) {
      expect(moving?.classList.contains('motion-reduce:animate-none')).toBe(true);
    }
  });

  it('opens each folder and file at its page in a new tab, saying where it goes', () => {
    for (const icon of DESKTOP.icons) {
      const link = getByRole(page, 'link', { name: `${icon.label}, ${icon.where} (opens in a new tab)` });
      expect(link.getAttribute('href')).toBe(icon.href);
      expect(link.getAttribute('target')).toBe('_blank');
    }
  });

  it('lays out the desktop as recordings, github, drafts, about.txt, then doodle.exe', () => {
    const desktop = page.querySelector<HTMLElement>('ul.contents');
    if (!desktop) throw new Error('The desktop has no icons.');
    // Each icon is its picture, then its name.
    const icons = desktop.querySelectorAll(
      ':scope > li > a, :scope > li > button',
    );
    const names = [...icons].map((icon) => icon.querySelector(':scope > span:nth-of-type(2)')?.textContent);
    expect(names).toEqual(['recordings', 'github', 'drafts', 'about.txt', 'doodle.exe']);
  });

  it('opens drafts and the Recycle Bin in their own windows', () => {
    for (const id of ['drafts', 'bin'] as const) {
      const icon = getByRole(page, 'button', { name: FOLDERS[id].label });
      expect(icon.dataset.openWindow).toBe(id);
      expect(icon.getAttribute('aria-haspopup')).toBe('dialog');
      expect(within(openWindow(page, id)).getByRole('heading', { name: FOLDERS[id].label })).toBeDefined();
    }
  });

  it("lists each folder's files in order, naomi.pptx first, each opening in Slides or Photos over the folder", () => {
    for (const id of ['drafts', 'bin'] as const) {
      const tiles = [...openWindow(page, id).querySelectorAll<HTMLElement>('[data-file]')];
      expect(tiles).toHaveLength(FOLDERS[id].files.length);
      FOLDERS[id].files.forEach((file, index) => {
        const tile = tiles[index];
        expect(tile?.textContent).toContain(file.name);
        expect(tile?.dataset.openWindow).toBe(file.pages.length > 1 ? 'slides' : 'photos');
        expect(tile?.dataset.viewFolder).toBe(id);
        expect(tile?.dataset.viewFile).toBe(String(index));
        expect(tile?.getAttribute('aria-haspopup')).toBe('dialog');
      });
    }
    expect(FOLDERS.drafts.files[0]?.name).toBe('naomi.pptx');
    expect(FOLDERS.drafts.files[0]?.pages).toHaveLength(12);
  });

  it('holds every page in Slides or Photos, each described, with each app named in its title bar', () => {
    const all = (['drafts', 'bin'] as const).flatMap((id) => FOLDERS[id].files.map((file) => file));
    for (const id of ['slides', 'photos'] as const) {
      const viewer = openWindow(page, id);
      expect(within(viewer).getByRole('heading', { name: FOLDER_WINDOW.viewers[id] })).toBeDefined();
      const shots = [...viewer.querySelectorAll<HTMLImageElement>('img[data-shot]')];
      const mine = all.filter((file) => (file.pages.length > 1 ? 'slides' : 'photos') === id);
      expect(shots.map((shot) => shot.alt)).toEqual(mine.flatMap((file) => file.pages.map((each) => each.alt)));
      expect(shots.every((shot) => shot.hidden && shot.alt.length > 0)).toBe(true);
    }
  });

  it('marks a picture as an AI joke, on its thumbnail and in Photos, only when its row says it is one', () => {
    for (const id of ['drafts', 'bin'] as const) {
      const folder: Folder = FOLDERS[id];
      const marked = [...openWindow(page, id).querySelectorAll<HTMLElement>('[data-ai-joke]')];
      const jokes = folder.files.filter((file) => file.aiJoke);
      expect(marked.map((tile) => tile.textContent?.includes(FOLDER_WINDOW.aiSticker))).toEqual(jokes.map(() => true));
    }
    const photos = openWindow(page, 'photos');
    const bin: Folder = FOLDERS.bin;
    const jokeFiles = bin.files.filter((file) => file.aiJoke).length;
    expect(photos.querySelectorAll('[data-viewer-file][data-ai-joke]')).toHaveLength(jokeFiles);
    // The banner waits hidden until a joke is opened.
    expect(within(photos).getByText(FOLDER_WINDOW.aiBanner).closest('[hidden]')).not.toBeNull();
  });

  it("fills a phone or tablet's screen with Photos and Slides, the file's folder and credit above the picture", () => {
    for (const id of ['photos', 'slides'] as const) {
      const viewer = openWindow(page, id);
      const has = (selector: string, name: string) =>
        expect(viewer.querySelector(selector)?.classList.contains(name), `${id} ${selector} ${name}`).toBe(true);
      has('[data-window-frame]', 'max-desk:h-full');
      has('[data-shot]', 'object-contain');
      const picture = viewer.querySelector('[data-shot]')?.parentElement;
      expect(picture?.classList.contains('max-desk:flex-1')).toBe(true);
      // The folder and credit share a line that goes first when narrow, and joins the arrows' line side by side.
      has('[data-file-facts]', 'max-desk:order-first');
      has('[data-file-facts]', 'desk:contents');
      expect(viewer.querySelector('[data-file-facts] [data-from]')).not.toBeNull();
      expect(viewer.querySelector('[data-file-facts] [data-credit-line]')).not.toBeNull();
    }
  });

  it('gives only the Recycle Bin an Empty button, which waits to say why it never empties', () => {
    const bin = openWindow(page, 'bin');
    expect(within(bin).getByRole('button', { name: FOLDERS.bin.empty.button })).toBeDefined();
    expect(bin.querySelector<HTMLElement>('desktop-folder')?.dataset.refusalText).toBe(FOLDERS.bin.empty.refusal);
    expect(openWindow(page, 'drafts').querySelector('[data-empty]')).toBeNull();
  });

  it('opens about.txt in a Notepad window, with the club, its parts and a way to the team', () => {
    const open = getByRole(page, 'button', { name: DESKTOP.about.label });
    expect(open.getAttribute('aria-haspopup')).toBe('dialog');
    expect(open.dataset.openWindow).toBe('about');
    const notepad = page.querySelector<HTMLElement>('dialog[data-window="about"]');
    if (!notepad) throw new Error('about.txt opens no window.');

    // The window is closed until about.txt is opened, so its contents are hidden from the accessibility tree.
    const title = { level: 2, name: DESKTOP.about.fileName, hidden: true } as const;
    expect(within(notepad).getByRole('heading', title)).toBeDefined();
    expect(within(notepad).getByText(DESKTOP.about.intro)).toBeDefined();
    for (const part of DESKTOP.about.parts) {
      expect(within(notepad).getByRole('heading', { level: 3, name: part.heading, hidden: true })).toBeDefined();
    }
    const team = within(notepad).getByRole('link', { name: DESKTOP.about.teamLink.command, hidden: true });
    expect(team.getAttribute('href')).toBe(DESKTOP.about.teamLink.href);
    // Its dots work like every other window's: close, and minimize into the dock. The blue one is only the look.
    const dots = within(notepad).getAllByRole('button', { hidden: true });
    expect(dots.map((dot) => dot.getAttribute('aria-label'))).toEqual([
      DESKTOP.windowButtons.close,
      DESKTOP.windowButtons.minimize,
    ]);
    expect(notepad.querySelector('[data-window-full]')).toBeNull();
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
    const dock = getByRole(page, 'navigation', { name: DESKTOP.dock.label });
    const links = within(dock).getAllByRole('link');
    // Each with its full name, and its one-word name for a phone.
    const names = (link: HTMLElement) => [...link.querySelectorAll('span:not([class*="grid"])')].map((name) => name.textContent);
    expect(links.map((link) => [...names(link), link.getAttribute('href')])).toEqual(
      PAGE_LINKS.map((link) => [link.short, link.label, link.href]),
    );
  });

  it('keeps a hidden dock button for every window, then the Recycle Bin, always there at the end', () => {
    const dock = getByRole(page, 'navigation', { name: DESKTOP.dock.label });
    const items = [...dock.querySelectorAll<HTMLElement>('[data-dock-item]')];
    expect(items.map((item) => item.dataset.dockItem)).toEqual([
      'call',
      'poll',
      'next',
      'arcade',
      'game',
      'doodle',
      'drafts',
      'photos',
      'slides',
      'about',
      'bin',
    ]);
    expect(items.filter((item) => !item.hidden).map((item) => item.dataset.dockItem)).toEqual(['bin']);
    // The Recycle Bin moved off the desktop into the dock.
    expect(page.querySelectorAll('[data-open-window="bin"]')).toHaveLength(1);
  });

  it("shows a phone the dock's sections, by their one-word names, and the Recycle Bin only", () => {
    const dock = getByRole(page, 'navigation', { name: DESKTOP.dock.label });
    expect(dock.parentElement?.classList.contains('hidden')).toBe(false);
    // Every window's button (and the separator after them) is left off a phone.
    const windows = [...dock.querySelectorAll<HTMLElement>('[data-dock-item]:not([data-dock-item="bin"])')];
    for (const button of windows) expect(button.closest('li')?.classList.contains('max-sm:hidden')).toBe(true);
    expect(dock.querySelector('[data-dock-apps-end]')?.classList.contains('max-sm:hidden')).toBe(true);
    // The sections and the Recycle Bin stay; a phone names each section by its one word.
    const kept = [...within(dock).getAllByRole('link'), getByRole(dock, 'button', { name: DESKTOP.dock.apps.bin })];
    for (const item of kept) expect(item.closest('li')?.classList.contains('max-sm:hidden')).toBe(false);
    const phoneNames = [...dock.querySelectorAll('a [class~="sm:hidden"]')].map((name) => name.textContent);
    expect(phoneNames).toEqual(PAGE_LINKS.map((link) => link.short));
  });

  it('keeps the dock in sight from a tablet up while the desktop is on screen, but not on a phone', () => {
    const dock = getByRole(page, 'navigation', { name: DESKTOP.dock.label });
    const row = dock.parentElement;
    if (!row) throw new Error('The dock has no row.');
    const classes = [...row.classList];
    expect(classes).toEqual(expect.arrayContaining(['sm:sticky', 'sm:bottom-4', 'sm:z-50']));
    // A phone's dock stays where it is: nothing in the row sticks without the tablet breakpoint.
    expect(classes).not.toContain('sticky');
    // The row lets clicks through beside the dock; the dock itself takes them.
    expect(classes).toContain('sm:pointer-events-none');
    expect(dock.classList.contains('sm:pointer-events-auto')).toBe(true);
  });

  it("gives the running game's dock button each game's cartridge and name, to show the one being played", () => {
    const button = page.querySelector<HTMLElement>('[data-dock-item="game"]');
    if (!button) throw new Error('The dock has no game button.');
    expect(button.querySelectorAll('svg')).toHaveLength(GAME_IDS.length);
    for (const game of GAME_IDS) {
      const name = within(button).getByText(ARCADE.games[game].name);
      expect(name.className).toContain(`in-data-[game=${game}]:flex`);
    }
  });
});
