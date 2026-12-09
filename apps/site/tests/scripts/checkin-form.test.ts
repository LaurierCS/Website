import { getByLabelText, getByRole } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GuestList from '../../src/components/checkin/GuestList.astro';
import { CHECKIN } from '../../src/content/checkin';
import { type OpenEvent, REMEMBERED_KEY } from '../../src/lib/checkin';
import { wireCheckinForm } from '../../src/lib/checkin-form';

const ENDPOINT = 'https://lcs.supabase.co/functions/v1/checkin';
const SAM = { firstName: 'Sam', lastName: 'Rivera', username: 'rive1234', domain: 'mylaurier.ca' };
const REVIEW: OpenEvent = {
  title: 'Review Session: CP164 Midterm',
  date: '2026-12-05',
  format: 'in_person',
  buildingCode: 'BA',
  room: '201',
  attendance: 41,
};
// 7:02pm in Toronto.
const ON_LIST = { listNumber: 42, checkedInAt: '2026-12-06T00:02:00Z' };

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let navigate: ReturnType<typeof vi.fn<(url: string) => void>>;
// One browser window for a whole test, so what one page remembers is there when it's loaded again.
let window: JSDOM['window'];
let document: Document;
let localStorage: Storage;

/** The function answers every check-in with `body`, as HTTP `status`. */
function functionAnswers(body: unknown, status = 200) {
  fetchMock.mockImplementation(async () => new Response(JSON.stringify(body), { status }));
}

/** What the last check-in sent. */
const lastSent = () => JSON.parse(String(fetchMock.mock.lastCall?.[1]?.body));

/**
 * The guest list on a freshly loaded page, wired up like the page's script does, with the code from a QR code's
 * link or none. It's rendered on the server, like the site, then run in the test's browser window.
 */
async function renderList(code: string | null = null, event: OpenEvent = REVIEW) {
  const container = await AstroContainer.create();
  document.body.innerHTML = await container.renderToString(GuestList, {
    props: { event, endpoint: ENDPOINT, code },
  });
  const root = document.querySelector<HTMLElement>('[data-checkin]');
  if (!root) throw new Error('The guest list did not render.');
  wireCheckinForm(root, { storage: localStorage, navigate });
}

const field = (label: string) => getByLabelText<HTMLInputElement>(document.body, label);
const codeField = () => field('Code on the screen');
const tiles = () => [...document.querySelectorAll('[data-code-tile]')].map((tile) => tile.textContent);

/** Types a code the way a keyboard does, so the tiles follow. */
function typeCode(code: string) {
  codeField().value = code;
  codeField().dispatchEvent(new window.Event('input'));
}

function fillIn(details: Partial<typeof SAM & { code: string }> = {}) {
  const { firstName, lastName, username, domain, code } = { ...SAM, code: 'kqrt', ...details };
  field('First name').value = firstName;
  field('Last name').value = lastName;
  field('Laurier username').value = username;
  getByRole<HTMLSelectElement>(document.body, 'combobox', { name: 'Email domain' }).value = domain;
  if (codeField().value === '') typeCode(code);
}

const submit = () => getByRole<HTMLButtonElement>(document.body, 'button', { name: /Add me to the list|Try again/ });

/** Presses the button and waits for the answer: the button is free again, or the list has replaced the form. */
async function addMe() {
  const button = submit();
  button.click();
  await vi.waitFor(() => expect(button.disabled && !button.closest('[hidden]')).toBe(false));
}

const message = () => document.querySelector('[data-message]')?.textContent;
const problem = (name: string) => document.querySelector<HTMLElement>(`[data-problem="${name}"]`);
const shown = (selector: string) => !document.querySelector(selector)?.closest('[hidden]');

beforeEach(() => {
  ({ window } = new JSDOM('', { url: 'https://lauriercs.org/checkin' }));
  ({ document, localStorage } = window);
  fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  navigate = vi.fn<(url: string) => void>();
  functionAnswers({ result: 'saved', ...ON_LIST });
  return () => vi.unstubAllGlobals();
});

describe('getting on the list', () => {
  it('sends a typed check-in and writes them on their line with a tick', async () => {
    await renderList();
    fillIn();

    await addMe();

    expect(lastSent()).toEqual({ action: 'submit', ...SAM, code: 'KQRT', source: 'typed' });
    expect(shown('form')).toBe(false);
    expect(document.querySelector('[data-done-kicker]')?.textContent).toBe(CHECKIN.done.saved);
    const title = document.querySelector('[data-done-title]');
    expect(title?.textContent).toBe('See you inside, Sam.');
    expect(document.activeElement).toBe(title);
    expect(document.querySelector('[data-done-number]')?.textContent).toBe('42');
    expect(document.querySelector('[data-done-name]')?.textContent).toBe('Sam Rivera');
    expect(document.querySelector('[data-done-time]')?.textContent).toBe('Checked in at 7:02 PM');
    const earlier = [...document.querySelectorAll('[data-earlier-number]')].map((number) => number.textContent);
    expect(earlier).toEqual(['39', '40', '41']);
  });

  it('only shows the lines before theirs that exist', async () => {
    functionAnswers({ result: 'saved', listNumber: 2, checkedInAt: ON_LIST.checkedInAt });
    await renderList();
    fillIn();

    await addMe();

    const lines = [...document.querySelectorAll<HTMLElement>('[data-earlier-line]')];
    expect(lines.filter((line) => !line.hidden).map((line) => line.textContent?.trim())).toEqual(['1']);
  });

  it("sends the QR code's code as scanned", async () => {
    await renderList('KQRT');
    fillIn();

    await addMe();

    expect(lastSent()).toMatchObject({ code: 'KQRT', source: 'qr' });
  });

  it("sends it as typed once the QR code's code is changed", async () => {
    await renderList('ABCD');
    fillIn();
    typeCode('kqrt');

    await addMe();

    expect(lastSent()).toMatchObject({ code: 'KQRT', source: 'typed' });
  });

  it('says when they are already on the list', async () => {
    functionAnswers({ result: 'already', ...ON_LIST });
    await renderList();
    fillIn();

    await addMe();

    expect(document.querySelector('[data-done-kicker]')?.textContent).toBe(CHECKIN.done.already);
  });

  it("goes to the event's Google Form when it uses one", async () => {
    functionAnswers({ result: 'redirect', url: 'https://forms.gle/abc' });
    await renderList();
    fillIn();

    submit().click();

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('https://forms.gle/abc'));
    expect(message()).toBe(CHECKIN.results.redirecting);
  });
});

describe('the code tiles', () => {
  it('show the letters typed, in capitals, and light the tile the next one goes in', async () => {
    await renderList();
    codeField().focus();
    typeCode('kq');

    expect(tiles()).toEqual(['K', 'Q', '', '']);
    const lit = [...document.querySelectorAll('[data-code-tile]')].map((tile) => tile.hasAttribute('data-active'));
    expect(lit).toEqual([false, false, true, false]);
  });

  it('go dark when the field loses focus', async () => {
    await renderList();
    codeField().focus();
    codeField().blur();

    expect(document.querySelectorAll('[data-code-tile][data-active]')).toHaveLength(0);
  });
});

describe('when it needs another go', () => {
  it('keeps what they typed and clears the wrong code, so they can type it again', async () => {
    functionAnswers({ result: 'wrong_code' });
    await renderList('ABCD');
    fillIn();

    await addMe();

    expect(problem('code')?.textContent).toBe(CHECKIN.results.wrongCode);
    expect(codeField().value).toBe('');
    expect(tiles()).toEqual(['', '', '', '']);
    expect(codeField().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(codeField());
    expect(field('First name').value).toBe('Sam');
    expect(field('Laurier username').value).toBe('rive1234');

    functionAnswers({ result: 'saved', ...ON_LIST });
    typeCode('kqrt');
    await addMe();
    expect(lastSent()).toMatchObject({ code: 'KQRT', source: 'typed' });
  });

  it.each([
    ['closed', { result: 'closed' }, 200, CHECKIN.results.closed],
    ['too many tries', { result: 'slow_down' }, 429, CHECKIN.results.slowDown],
    ['an outage', { error: 'unavailable' }, 503, CHECKIN.results.failed],
  ])('says so on %s, keeps what they typed, and offers to try again', async (_, body, status, said) => {
    functionAnswers(body, status);
    await renderList();
    fillIn();

    await addMe();

    expect(message()).toBe(said);
    expect(submit().textContent).toContain(CHECKIN.tryAgain);
    expect(field('Last name').value).toBe('Rivera');
    expect(localStorage.getItem(REMEMBERED_KEY)).toBeNull();
  });
});

describe('before sending', () => {
  it('says what is wrong beside each field and sends nothing', async () => {
    await renderList();
    fillIn({ firstName: ' ', username: 'jsmith', code: 'KQ' });

    submit().click();

    expect(problem('firstName')?.textContent).toBe(CHECKIN.problems.firstName);
    expect(problem('lastName')?.hidden).toBe(true);
    expect(problem('username')?.textContent).toBe(CHECKIN.usernameHints['mylaurier.ca']);
    expect(problem('code')?.textContent).toBe(CHECKIN.problems.code);
    expect(document.activeElement).toBe(field('First name'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("checks a username against its domain's rule", async () => {
    await renderList();
    fillIn({ username: 'j.smith', domain: 'wlu.ca' });

    await addMe();

    expect(lastSent()).toMatchObject({ username: 'j.smith', domain: 'wlu.ca' });
  });
});

describe('remembering them on this device', () => {
  it('shows they are on the list when they come back to the same event, instead of asking again', async () => {
    await renderList();
    fillIn();
    await addMe();

    await renderList();

    expect(shown('form')).toBe(false);
    expect(document.querySelector('[data-done-kicker]')?.textContent).toBe(CHECKIN.done.saved);
    expect(document.querySelector('[data-done-title]')?.textContent).toBe('See you inside, Sam.');
    expect(document.querySelector('[data-done-number]')?.textContent).toBe('42');
    expect(document.querySelector('[data-done-time]')?.textContent).toBe('Checked in at 7:02 PM');
    expect(document.activeElement).toBe(document.body);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fills in their details for the next event, with the form', async () => {
    await renderList();
    fillIn();
    await addMe();
    expect(document.querySelector('[data-not-you]')?.textContent).toBe('Not Sam?');

    await renderList(null, { ...REVIEW, title: 'Hack Night', date: '2026-12-12' });

    expect(shown('form')).toBe(true);
    expect(field('First name').value).toBe('Sam');
    expect(field('Laurier username').value).toBe('rive1234');
    expect(codeField().value).toBe('');
    expect(shown('[data-remembered]')).toBe(true);
  });

  it('gives the next person on this device the form with Clear my details', async () => {
    await renderList();
    fillIn();
    await addMe();
    await renderList();

    getByRole(document.body, 'button', { name: CHECKIN.forget }).click();

    expect(shown('form')).toBe(true);
    expect(field('First name').value).toBe('');
    expect(document.activeElement).toBe(field('First name'));
    expect(submit().textContent).toContain(CHECKIN.submit);
    expect(localStorage.getItem(REMEMBERED_KEY)).toBeNull();
  });

  it('remembers nothing before it works', async () => {
    await renderList();
    fillIn();

    submit().click();

    expect(localStorage.getItem(REMEMBERED_KEY)).toBeNull();
    expect(shown('[data-remembered]')).toBe(false);
  });

  it('forgets them with Clear my details', async () => {
    localStorage.setItem(REMEMBERED_KEY, JSON.stringify({ ...SAM, domain: 'wlu.ca' }));
    await renderList();

    getByRole(document.body, 'button', { name: CHECKIN.forget }).click();

    expect(localStorage.getItem(REMEMBERED_KEY)).toBeNull();
    expect(field('First name').value).toBe('');
    expect(getByRole<HTMLSelectElement>(document.body, 'combobox', { name: 'Email domain' }).value).toBe('mylaurier.ca');
    expect(document.activeElement).toBe(field('First name'));
    expect(shown('[data-remembered]')).toBe(false);
  });
});

describe('remembering feedback', () => {
  it('remembers the key after a saved check-in and shows the reminder', async () => {
    functionAnswers({ result: 'saved', ...ON_LIST, feedbackKey: 'new-key' });
    await renderList();
    fillIn();
    await addMe();
    expect(JSON.parse(localStorage.getItem(REMEMBERED_KEY) ?? '').onList.feedbackKey).toBe('new-key');
    expect(shown('[data-response-reminder]')).toBe(true);
  });

  it('keeps the key when an already response is for the same event', async () => {
    const line = { ...REVIEW, ...ON_LIST, feedbackKey: 'saved-key' };
    localStorage.setItem(REMEMBERED_KEY, JSON.stringify({ ...SAM, onList: line }));
    await renderList('KQRT');
    functionAnswers({ result: 'already', ...ON_LIST });
    // A second submit can arrive while a device already has this event's key.
    document.querySelector('form')?.dispatchEvent(new window.Event('submit', { cancelable: true }));
    const kicker = () => document.querySelector('[data-done-kicker]')?.textContent;
    await vi.waitFor(() => expect(kicker()).toBe(CHECKIN.done.already));
    expect(JSON.parse(localStorage.getItem(REMEMBERED_KEY) ?? '').onList.feedbackKey).toBe('saved-key');
  });

  it('warns before clearing a key that can still be used', async () => {
    const line = { ...REVIEW, ...ON_LIST, feedbackKey: 'saved-key' };
    localStorage.setItem(REMEMBERED_KEY, JSON.stringify({ ...SAM, onList: line }));
    await renderList();
    functionAnswers({
      state: 'waiting', event: { ...REVIEW, slug: null, category: 'review' }, opensAt: ON_LIST.checkedInAt,
      closesAt: '2026-12-08T20:00:00Z', rating: null, comment: null, updatedAt: null,
    });
    getByRole(document.body, 'button', { name: CHECKIN.forget }).click();
    const confirm = await vi.waitFor(() => getByRole(document.body, 'button', { name: CHECKIN.confirmForget }));
    expect(document.body.textContent).toContain(CHECKIN.forgetWarning);
    expect(localStorage.getItem(REMEMBERED_KEY)).toContain('saved-key');
    confirm.click();
    expect(localStorage.getItem(REMEMBERED_KEY)).toBeNull();
  });

  it('clears a key immediately when the function says it is unknown', async () => {
    const line = { ...REVIEW, ...ON_LIST, feedbackKey: 'old-key' };
    localStorage.setItem(REMEMBERED_KEY, JSON.stringify({ ...SAM, onList: line }));
    await renderList();
    functionAnswers({ state: 'unknown' });
    getByRole(document.body, 'button', { name: CHECKIN.forget }).click();
    await vi.waitFor(() => expect(localStorage.getItem(REMEMBERED_KEY)).toBeNull());
  });
});
