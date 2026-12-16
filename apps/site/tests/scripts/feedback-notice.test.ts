/** Exercises the site-wide feedback notice in a browser-like page. */
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FEEDBACK_DELAY_MS, type FeedbackStatus } from '../../src/lib/feedback';
import { REMEMBERED_KEY, readRemembered, writeRemembered } from '../../src/lib/checkin';
import { readFeedback } from '../../src/lib/queries/feedback';
import { wireFeedbackNotice } from '../../src/scripts/feedback-notice';

const EVENT = { title: 'Review Session: CP164 Midterm', date: '2026-12-05', slug: 'review', category: 'review' as const, buildingCode: 'BA', room: '201' };
const KEY = 'sample-key';
const CHECKED_IN = '2026-12-06T00:02:00Z';
const OPEN: FeedbackStatus = {
  state: 'open', event: EVENT, opensAt: '2026-12-06T00:32:00Z', closesAt: '2026-12-08T20:00:00Z',
  rating: null, comment: null, updatedAt: null,
};
const WAITING: FeedbackStatus = { ...OPEN, state: 'waiting' };
const SENT: FeedbackStatus = { ...OPEN, state: 'sent', rating: 4, comment: null, updatedAt: CHECKED_IN };
const CLOSED: FeedbackStatus = { ...OPEN, state: 'closed', opensAt: null, closesAt: null };
const UNKNOWN: FeedbackStatus = { state: 'unknown' };

let window: JSDOM['window'];
let clock: number;
let storage: Storage;
type StatusReader = typeof readFeedback;
let readStatus: ReturnType<typeof vi.fn<StatusReader>>;
let cleanup: (() => void) | undefined;

function page(path = '/events', swappedToFeedback = false) {
  const normalizedPath = path.replace(/\/$/, '') || '/';
  const hasResponsePage = normalizedPath === '/checkin' || normalizedPath === '/feedback';
  const response = hasResponsePage
    ? `<div data-response-page ${normalizedPath === '/checkin' && !swappedToFeedback ? 'hidden' : ''}></div>`
    : '';
  window = new JSDOM(`<!doctype html><html style="--badge: #e4405f; --bg-page: #121a2b; --text: #fff"><head><title>Laurier Computing Society</title><link rel="icon" href="/favicon.svg"></head><body data-feedback-endpoint="https://example.supabase.co/functions/v1/checkin">
    <a data-feedback-notice-desktop href="/feedback" hidden>Leave feedback</a>
    <li data-feedback-notice-mobile hidden><a data-feedback-notice-link href="/feedback">Leave feedback</a><span data-feedback-notice-event></span></li>
    <button data-menu-open>Menu</button><span data-feedback-menu-count hidden>1</span>
    ${response}
  </body></html>`, { url: `https://lauriercs.org${path}` }).window;
  storage = window.localStorage;
  const context = {
    drawImage: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillText: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
  vi.spyOn(window.HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
  vi.spyOn(window.HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,badged');
  class ReadyImage {
    onload: (() => void) | null = null;
    set src(_value: string) { this.onload?.(); }
  }
  Object.defineProperty(window, 'Image', { configurable: true, value: ReadyImage });
  if (!swappedToFeedback) {
    writeRemembered(storage, {
      firstName: 'Sam', lastName: 'Rivera', username: 'rive1234', domain: 'mylaurier.ca',
      onList: { title: EVENT.title, date: EVENT.date, checkedInAt: CHECKED_IN, listNumber: 42, feedbackKey: KEY },
    });
  }
  cleanup = wireFeedbackNotice(window.document, {
    endpoint: 'https://example.supabase.co/functions/v1/checkin',
    storage,
    now: () => clock,
    readStatus,
  });
}

beforeEach(() => {
  clock = Date.parse(CHECKED_IN) + FEEDBACK_DELAY_MS;
  readStatus = vi.fn<StatusReader>(async () => OPEN);
});

afterEach(() => {
  cleanup?.();
  cleanup = undefined;
  window?.close();
  vi.restoreAllMocks();
});

const desktopNotice = () => window.document.querySelector<HTMLElement>('[data-feedback-notice-desktop]');
const mobileNotice = () => window.document.querySelector<HTMLElement>('[data-feedback-notice-mobile]');

it('does not ask without a remembered feedback key', async () => {
  page('/events', true);
  await Promise.resolve();
  expect(readStatus).not.toHaveBeenCalled();
  expect(desktopNotice()?.hidden).toBe(true);
});

it('waits until 30 minutes after check-in, then shows the notice on open status', async () => {
  clock -= 5 * 60 * 1000;
  page();
  await Promise.resolve();
  expect(readStatus).not.toHaveBeenCalled();
  clock += 6 * 60 * 1000;
  window.dispatchEvent(new window.PageTransitionEvent('pageshow'));
  await vi.waitFor(() => expect(readStatus).toHaveBeenCalledWith('https://example.supabase.co/functions/v1/checkin', KEY));
  await vi.waitFor(() => expect(desktopNotice()?.hidden).toBe(false));
  expect(mobileNotice()?.hidden).toBe(false);
  expect(window.document.title).toBe('(1) Laurier Computing Society');
  expect(window.document.querySelector('[data-feedback-notice-event]')?.textContent).toBe(EVENT.title);
  expect(window.document.querySelector('[data-feedback-notice-link]')?.getAttribute('aria-label')).toContain(EVENT.title);
  expect(window.document.querySelector('[data-menu-open]')?.getAttribute('aria-label')).toContain(EVENT.title);
  expect(window.document.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('data:image/png;base64,badged');
});

it.each(['waiting', 'sent'])('shows nothing for %s status', async (state) => {
  readStatus.mockResolvedValueOnce(state === 'waiting' ? WAITING : SENT);
  page();
  await vi.waitFor(() => expect(readStatus).toHaveBeenCalledOnce());
  expect(desktopNotice()?.hidden).toBe(true);
  expect(window.document.title).toBe('Laurier Computing Society');
});

it.each(['closed', 'unknown'])('forgets only the feedback key for %s status', async (state) => {
  readStatus.mockResolvedValueOnce(state === 'unknown' ? UNKNOWN : CLOSED);
  page();
  await vi.waitFor(() => expect(readStatus).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(readRemembered(storage)?.onList?.feedbackKey).toBeUndefined());
  expect(readRemembered(storage)?.firstName).toBe('Sam');
  expect(storage.getItem(REMEMBERED_KEY)).toContain('CP164 Midterm');
  expect(desktopNotice()?.hidden).toBe(true);
});

it.each(['pageshow', 'visibilitychange'])('restores the title and icon after a later status is no longer open on %s', async (eventName) => {
  readStatus.mockResolvedValueOnce(OPEN).mockResolvedValueOnce(SENT);
  page();
  await vi.waitFor(() => expect(readStatus).toHaveBeenCalledOnce());
  await vi.waitFor(() => expect(desktopNotice()?.hidden).toBe(false));
  if (eventName === 'pageshow') window.dispatchEvent(new window.PageTransitionEvent('pageshow'));
  else window.document.dispatchEvent(new window.Event('visibilitychange'));
  await vi.waitFor(() => expect(readStatus).toHaveBeenCalledTimes(2));
  await vi.waitFor(() => expect(desktopNotice()?.hidden).toBe(true));
  expect(window.document.title).toBe('Laurier Computing Society');
  expect(window.document.querySelector('link[rel="icon"]')?.getAttribute('href')).toContain('/favicon.svg');
});

it.each(['/feedback', '/checkin'])('does not request or show the notice at %s when feedback is already on screen', async (path) => {
  page(path, true);
  await Promise.resolve();
  expect(readStatus).not.toHaveBeenCalled();
  expect(desktopNotice()?.hidden).toBe(true);
});

it('clears the notice when check-in swaps to the feedback view', async () => {
  page('/checkin');
  await vi.waitFor(() => expect(desktopNotice()?.hidden).toBe(false));
  window.history.replaceState(window.history.state, '', '/feedback');
  window.document.querySelector('[data-response-page]')?.removeAttribute('hidden');
  await vi.waitFor(() => expect(desktopNotice()?.hidden).toBe(true));
  expect(window.document.title).toBe('Laurier Computing Society');
});

it('keeps the key and hides the notice when the status request fails', async () => {
  readStatus.mockRejectedValueOnce(new Error('offline'));
  page();
  await vi.waitFor(() => expect(readStatus).toHaveBeenCalledOnce());
  expect(readRemembered(storage)?.onList?.feedbackKey).toBe(KEY);
  expect(desktopNotice()?.hidden).toBe(true);
});
