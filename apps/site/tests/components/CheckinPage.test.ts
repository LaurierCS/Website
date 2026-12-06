import { getAllByRole, getByLabelText, getByRole, queryByRole } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import CheckinPage from '../../src/components/checkin/CheckinPage.astro';
import { CHECKIN } from '../../src/content/checkin';
import type { CheckinStatus } from '../../src/lib/checkin';

const ENDPOINT = 'https://lcs.supabase.co/functions/v1/checkin';
const NOW = new Date('2026-12-10T20:00:00Z'); // 3pm Thursday in Toronto
const REVIEW: CheckinStatus = {
  state: 'open',
  event: {
    title: 'Review Session: CP164 Midterm',
    date: '2026-12-05',
    format: 'in_person',
    buildingCode: 'BA',
    room: '201',
    attendance: 41,
  },
};

const HACK_NIGHT = { title: 'Hack Night', opensAt: '2026-12-17T23:45:00Z', slug: 'hack-night' };

/** The check-in page as a visitor's browser gets it. */
async function renderPage(status: CheckinStatus | null, code: string | null = null): Promise<HTMLElement> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(CheckinPage, {
    props: { status, endpoint: ENDPOINT, code, here: '/checkin?p=KQRT', now: NOW },
  });
  return new JSDOM(html).window.document.body;
}

/** Text with its white space squeezed, as it reads. */
const read = (element: Element | null | undefined) => element?.textContent?.replace(/\s+/g, ' ').trim();

describe('the guest list, while check-in is open', () => {
  it("says get on tonight's list, and how many are on it", async () => {
    const page = await renderPage(REVIEW);

    expect(getAllByRole(page, 'heading', { level: 1 })[0]?.textContent).toBe(CHECKIN.open.title);
    expect(page.textContent).toContain('41 people on the list');
    expect(page.textContent).toContain('Tonight · 41 on the list');
  });

  it("heads the sheet with the event, its day and room, and blurs out the last names before yours", async () => {
    const page = await renderPage(REVIEW);

    expect(getByRole(page, 'heading', { level: 2 }).textContent).toBe('Review Session: CP164 Midterm');
    expect(page.textContent).toContain('Sat, Dec 5 · BA201');
    const earlier = getByRole(page, 'list', { name: CHECKIN.sheet.earlier });
    expect(getAllByRole(earlier, 'listitem').map(read)).toEqual(['40', '41']);
    expect(read(page.querySelector('form p'))).toBe("42 That's you");
  });

  it('starts the list at 1 when nobody is on it yet', async () => {
    const page = await renderPage({ ...REVIEW, event: { ...REVIEW.event, attendance: 0 } });

    expect(queryByRole(page, 'list', { name: CHECKIN.sheet.earlier })).toBeNull();
    expect(read(page.querySelector('form p'))).toBe("1 That's you");
  });

  it('asks for a name, a Laurier username and the code on the screen', async () => {
    const page = await renderPage(REVIEW);

    expect(getByLabelText(page, 'First name')).toBeDefined();
    expect(getByLabelText(page, 'Last name')).toBeDefined();
    expect(getByLabelText(page, 'Laurier username')).toBeDefined();
    const domains = getByRole(page, 'combobox', { name: 'Email domain' });
    expect([...domains.querySelectorAll('option')].map((option) => option.textContent)).toEqual(['@mylaurier.ca', '@wlu.ca']);
    expect(getByLabelText<HTMLInputElement>(page, 'Code on the screen').value).toBe('');
    expect(page.textContent).toContain(CHECKIN.privacy);
    expect(getByRole(page, 'button', { name: CHECKIN.submit }).getAttribute('type')).toBe('submit');
  });

  it('sends to the function, as typed', async () => {
    const form = (await renderPage(REVIEW)).querySelector<HTMLFormElement>('form');

    expect(form?.dataset.endpoint).toBe(ENDPOINT);
    expect(form?.dataset.source).toBe('typed');
  });

  it("puts the QR code's code in the tiles, and sends it as scanned", async () => {
    const page = await renderPage(REVIEW, 'KQRT');

    expect(getByLabelText<HTMLInputElement>(page, 'Code on the screen').value).toBe('KQRT');
    expect([...page.querySelectorAll('[data-code-tile]')].map((tile) => tile.textContent?.trim())).toEqual(['K', 'Q', 'R', 'T']);
    expect(page.querySelector('form')?.dataset.source).toBe('qr');
  });

  it("keeps the line they're written on hidden until they're on the list", async () => {
    const page = await renderPage(REVIEW);

    for (const done of page.querySelectorAll('[data-when="done"]')) expect(done.hasAttribute('hidden')).toBe(true);
  });
});

describe('the clipboard, while check-in is closed', () => {
  it('says so, with the next event, when its check-in opens and a link to its page', async () => {
    const page = await renderPage({ state: 'closed', next: HACK_NIGHT });

    expect(getByRole(page, 'heading', { level: 1 }).textContent).toBe(CHECKIN.closed.title);
    expect(getByRole(page, 'heading', { level: 2 }).textContent).toBe('Hack Night');
    expect(page.textContent).toContain('Check-in opens Thursday 17 December at 6:45 PM');
    expect(page.querySelector('form')).toBeNull();
    expect(getByRole(page, 'link', { name: CHECKIN.closed.viewEvent }).getAttribute('href')).toBe('/events/hack-night');
    expect(getByRole(page, 'link', { name: CHECKIN.closed.seeEvents }).getAttribute('href')).toBe('/#events');
  });

  it('only offers all events when the next event has no page yet', async () => {
    const page = await renderPage({ state: 'closed', next: { ...HACK_NIGHT, slug: null } });

    expect(queryByRole(page, 'link', { name: CHECKIN.closed.viewEvent })).toBeNull();
    expect(getByRole(page, 'link', { name: CHECKIN.closed.seeEvents })).toBeDefined();
  });

  it('says when check-in opens later today', async () => {
    const page = await renderPage({ state: 'closed', next: { ...HACK_NIGHT, opensAt: '2026-12-10T23:45:00Z' } });

    expect(page.textContent).toContain('Check-in opens today at 6:45 PM');
  });

  it('says nothing is on the list yet when nothing is coming up', async () => {
    const page = await renderPage({ state: 'closed', next: null });

    expect(page.textContent).toContain(CHECKIN.closed.nothingNext);
    expect(page.textContent).not.toContain(CHECKIN.closed.nextLabel);
    expect(queryByRole(page, 'link', { name: CHECKIN.closed.viewEvent })).toBeNull();
  });
});

describe('the clipboard, when check-in could not be loaded', () => {
  it('says so, and loads the same address again', async () => {
    const page = await renderPage(null);

    expect(getByRole(page, 'alert').textContent).toContain(CHECKIN.failed.title);
    expect(getByRole(page, 'link', { name: CHECKIN.failed.tryAgain }).getAttribute('href')).toBe('/checkin?p=KQRT');
    expect(queryByRole(page, 'heading', { name: CHECKIN.closed.title })).toBeNull();
  });
});
