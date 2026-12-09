/** Exercises both real Astro routes with a browser and the feedback function's replies. */
import { fireEvent, getByRole } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FEEDBACK } from '../../src/content/feedback';
import { readRemembered, writeRemembered } from '../../src/lib/checkin';
import { requiredElement } from '../../src/lib/dom';
import { wireFeedbackForm } from '../../src/lib/feedback-form';
import { getCheckinStatus } from '../../src/lib/queries/checkin';
import CheckinPage from '../../src/pages/checkin.astro';
import FeedbackPage from '../../src/pages/feedback.astro';

vi.mock('../../src/lib/queries/checkin', () => ({
  getCheckinEndpoint: () => 'https://example.supabase.co/functions/v1/checkin',
  getCheckinStatus: vi.fn(),
}));

const EVENT = {
  title: 'Review Session: CP164 Midterm', date: '2026-12-05', slug: 'review',
  category: 'review', buildingCode: 'BA', room: '201',
};
const KEY = 'sample-key';
const CHECKED_IN = '2026-12-06T00:02:00Z';
const OPEN = {
  state: 'open', event: EVENT, opensAt: '2026-12-06T00:32:00Z', closesAt: '2026-12-08T20:00:00Z',
  rating: null, comment: null, updatedAt: null,
};
const SENT = { ...OPEN, state: 'sent', rating: 3.5, comment: 'Good practice!', updatedAt: '2026-12-06T00:41:00Z' };
let window: JSDOM['window'];
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let replace: ReturnType<typeof vi.fn<(url: string) => void>>;

function answer(body: unknown, code = 200) {
  return new Response(JSON.stringify(body), { status: code });
}

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchMock);
  replace = vi.fn<(url: string) => void>();
  vi.mocked(getCheckinStatus).mockResolvedValue({ state: 'closed', next: null });
});

afterEach(() => {
  window?.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function page({ key = true, openCheckin = false, route = '/feedback' } = {}) {
  if (openCheckin) vi.mocked(getCheckinStatus).mockResolvedValue({
    state: 'open', event: { ...EVENT, format: 'in_person', attendance: 42 },
  });
  const container = await AstroContainer.create();
  const url = 'https://lauriercs.org' + route;
  const response = await container.renderToResponse(route === '/feedback' ? FeedbackPage : CheckinPage, {
    request: new Request(url),
  });
  expect(response.headers.get('cache-control')).toBe('no-store');
  ({ window } = new JSDOM(await response.text(), { url }));
  if (key) writeRemembered(window.localStorage, {
    firstName: 'Sam', lastName: 'Rivera', domain: 'mylaurier.ca', username: 'rive1234',
    onList: { title: EVENT.title, date: EVENT.date, checkedInAt: CHECKED_IN, listNumber: 42, feedbackKey: KEY },
  });
  const root = requiredElement<HTMLElement>(window.document, '[data-response-page]');
  if (route === '/feedback') wireFeedbackForm(root, { storage: window.localStorage, replace });
  return root;
}

const title = (root: HTMLElement) => getByRole(root, 'heading', { level: 1 }).textContent;
const send = (root: HTMLElement) => getByRole<HTMLButtonElement>(root, 'button', { name: FEEDBACK.send });
const rating = (root: HTMLElement) => getByRole(root, 'slider', { name: FEEDBACK.rating });
const comment = (root: HTMLElement) => getByRole<HTMLTextAreaElement>(root, 'textbox', { name: FEEDBACK.comment });

it('with no key shows check in first or sends the visitor to open check-in', async () => {
  const root = await page({ key: false });
  expect(title(root)).toBe(FEEDBACK.absent.title);
  expect(fetchMock).not.toHaveBeenCalled();
  window.close();
  await page({ key: false, openCheckin: true });
  expect(replace).toHaveBeenCalledWith('/checkin');
});

it.each(['closed', 'unknown'])('forgets a %s key and goes to open check-in', async (state) => {
  fetchMock.mockResolvedValueOnce(answer(state === 'closed' ? { ...OPEN, state } : { state }));
  await page({ openCheckin: true });
  await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/checkin'));
  expect(readRemembered(window.localStorage)?.onList?.feedbackKey).toBeUndefined();
});

it.each([
  [{ ...OPEN, state: 'closed' }, 'closed on Tuesday 8 December'],
  [{ ...OPEN, state: 'closed', opensAt: null, closesAt: null }, 'has closed'],
  [{ state: 'unknown' }, 'has closed'],
])('shows and forgets a closed or unknown response without open check-in', async (reply, text) => {
  fetchMock.mockResolvedValueOnce(answer(reply));
  const root = await page();
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.closed.title));
  expect(root.querySelector('[data-response-intro]')?.textContent).toContain(text);
  expect(readRemembered(window.localStorage)?.onList?.feedbackKey).toBeUndefined();
});

it('shows a request failure and lets the visitor retry the lookup', async () => {
  fetchMock.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(answer(OPEN));
  const root = await page();
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.errors.failed));
  expect(readRemembered(window.localStorage)?.onList?.feedbackKey).toBe(KEY);
  getByRole(root, 'button', { name: FEEDBACK.retry }).click();
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.openTitle));
});

it('requires a rating, accepts both star halves and arrow keys, and reloads the saved answer', async () => {
  fetchMock
    .mockResolvedValueOnce(answer(OPEN))
    .mockResolvedValueOnce(answer({ result: 'saved' }))
    .mockResolvedValueOnce(answer(SENT));
  const root = await page();
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.openTitle));
  expect(root.querySelector('[data-response-event-date]')?.textContent).toBe('Sat, Dec 5 · BA201');
  send(root).click();
  expect(getByRole(root, 'alert').textContent).toBe(FEEDBACK.required);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const star = requiredElement<HTMLElement>(rating(root), '[data-star="4"]');
  vi.spyOn(star, 'getBoundingClientRect').mockReturnValue(new window.DOMRect(0, 0, 40, 40));
  fireEvent.click(star, { clientX: 30 });
  expect(rating(root).getAttribute('aria-valuenow')).toBe('4');
  fireEvent.click(star, { clientX: 10 });
  expect(rating(root).getAttribute('aria-valuetext')).toBe('3.5 out of 5 stars');
  fireEvent.keyDown(rating(root), { key: 'ArrowLeft' });
  expect(rating(root).getAttribute('aria-valuenow')).toBe('3');
  fireEvent.keyDown(rating(root), { key: 'ArrowRight' });
  fireEvent.input(comment(root), { target: { value: 'Good practice!' } });
  expect(root.querySelector('[data-response-count]')?.textContent).toBe('14 / 1000');
  send(root).click();
  expect(getByRole<HTMLButtonElement>(root, 'button', { name: FEEDBACK.sending }).disabled).toBe(true);
  await vi.waitFor(() => expect(title(root)).toBe('Thanks, Sam.'));
  expect(fetchMock.mock.calls.map(([, request]) => JSON.parse(String(request?.body)))).toEqual([
    { action: 'feedback_status', key: KEY },
    { action: 'feedback', key: KEY, rating: 3.5, comment: 'Good practice!' },
    { action: 'feedback_status', key: KEY },
  ]);
  expect(root.querySelector('[data-response-sent-time]')?.textContent).toBe('Sent at 7:41 PM');
  getByRole(root, 'button', { name: FEEDBACK.sent.edit }).click();
  expect(comment(root).value).toBe('Good practice!');
  expect(rating(root).getAttribute('aria-valuenow')).toBe('3.5');
});

it.each([
  ['not_open_yet', 200], ['closed', 200], ['slow_down', 429], ['invalid_input', 400], ['failed', 503],
] as const)('keeps the draft after a %s submit error', async (result, code) => {
  fetchMock.mockResolvedValueOnce(answer(OPEN)).mockResolvedValueOnce(answer({ result }, code));
  const root = await page();
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.openTitle));
  fireEvent.keyDown(rating(root), { key: 'ArrowUp' });
  fireEvent.input(comment(root), { target: { value: 'My draft' } });
  send(root).click();
  await vi.waitFor(() => expect(getByRole(root, 'alert').textContent).toBe(FEEDBACK.errors[result]));
  expect(comment(root).value).toBe('My draft');
  expect(rating(root).getAttribute('aria-valuenow')).toBe('0.5');
});

it('forgets an unknown key when sending and asks the visitor to check in first', async () => {
  fetchMock.mockResolvedValueOnce(answer(OPEN)).mockResolvedValueOnce(answer({ result: 'unknown_key' }));
  const root = await page({ openCheckin: true });
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.openTitle));
  fireEvent.keyDown(rating(root), { key: 'ArrowUp' });
  send(root).click();
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.absent.title));
  expect(replace).not.toHaveBeenCalled();
  expect(readRemembered(window.localStorage)?.onList?.feedbackKey).toBeUndefined();
});

it('refreshes waiting feedback when the visitor returns after it opens', async () => {
  vi.setSystemTime(new Date('2026-12-06T00:10:00Z'));
  fetchMock.mockResolvedValueOnce(answer({ ...OPEN, state: 'waiting' })).mockResolvedValueOnce(answer(OPEN));
  const root = await page();
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.waiting.title));
  expect(root.querySelector('[data-response-opens]')?.textContent).toBe('Feedback opens at 7:32 PM');
  vi.setSystemTime(new Date(OPEN.opensAt));
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await vi.waitFor(() => expect(title(root)).toBe(FEEDBACK.openTitle));
});

it('switches the check-in page in place when the tab returns after 30 minutes', async () => {
  vi.setSystemTime(new Date('2026-12-06T00:31:00Z'));
  fetchMock.mockResolvedValueOnce(answer(OPEN));
  const root = await page({ route: '/checkin', openCheckin: true });
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', window.document);
  await import('../../src/scripts/checkin-form');
  expect(root.hidden).toBe(true);
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  expect(fetchMock).not.toHaveBeenCalled();
  vi.setSystemTime(new Date(OPEN.opensAt));
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  await vi.waitFor(() => expect(window.location.pathname).toBe('/feedback'));
  expect(root.hidden).toBe(false);
  expect(title(root)).toBe(FEEDBACK.openTitle);
});
