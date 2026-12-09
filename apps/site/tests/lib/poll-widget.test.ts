import { getByRole, getByText } from '@testing-library/dom';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PollWindow from '../../src/components/desktop/PollWindow.astro';
import { DESKTOP } from '../../src/content/desktop';
import type { VoteOutcome } from '../../src/lib/hero-api';
import type { PollFeed } from '../../src/lib/live';
import { type Poll, PICK_KEY } from '../../src/lib/poll';
import { type PollDeps, wirePoll } from '../../src/lib/poll-widget';

const FIRST = '1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b';
const SECOND = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b';
// Monday 7 December 2026, noon in Toronto; the poll closes at the end of Friday.
const NOW = new Date('2026-12-07T17:00:00Z');

const POLL: Poll = {
  id: '7d1f6c1e-0b5a-4c8e-9a51-2f4a8f1e9b10',
  question: 'What should the next workshop be?',
  closesAt: '2026-12-12T04:59:59.999Z',
  options: [
    { id: FIRST, position: 1, label: 'Git, the basics', votes: 3 },
    { id: SECOND, position: 2, label: 'Resume review', votes: 1 },
  ],
};

let feed: PollFeed | null;
let storage: Storage;

/**
 * The poll window as the page sends it, wired with `deps` over these defaults. Rendered in Node, where Astro
 * renders, then run in a browser-like page.
 */
async function openPoll(deps: Partial<PollDeps> = {}, poll: Poll = POLL): Promise<HTMLElement> {
  const container = await AstroContainer.create();
  const html = await container.renderToString(PollWindow, { props: { poll } });
  const page = new JSDOM(html, { url: 'https://lauriercs.org/' }).window;
  storage = page.localStorage;
  storage.clear();
  if (remembered) storage.setItem(PICK_KEY, remembered);
  const root = page.document.querySelector<HTMLElement>('poll-window');
  if (!root) throw new Error('The poll window is missing.');
  wirePoll(root, {
    storage,
    vote: async () => 'saved',
    watch: (_pollId, listener) => {
      feed = listener;
      return () => undefined;
    },
    now: () => NOW,
    ...deps,
  });
  return root;
}

const option = (root: HTMLElement, label: string) => getByRole(root, 'button', { name: new RegExp(label) });
const footer = (root: HTMLElement) => root.querySelector('[data-footer]')?.textContent;
const submit = (root: HTMLElement) => {
  const button = root.querySelector<HTMLButtonElement>('[data-submit]');
  if (!button) throw new Error('Vote is missing.');
  return button;
};
/** Chooses the option labelled `label` and presses Vote. */
const voteFor = (root: HTMLElement, label: string) => {
  option(root, label).click();
  submit(root).click();
};

// What this device remembers before the window opens, as stored.
let remembered: string | null;

beforeEach(() => {
  feed = null;
  remembered = null;
  vi.useFakeTimers({ toFake: ['setTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the poll window', () => {
  it('waits for a pick, with the count, when it closes and the hint', async () => {
    const root = await openPoll();
    expect(root.dataset.stage).toBe('pick');
    expect(footer(root)).toBe(`4 votes · closes Friday`);
    expect(option(root, 'Git').getAttribute('aria-disabled')).toBe('false');
    expect(submit(root).disabled).toBe(true);
    expect(submit(root).hasAttribute('data-accent')).toBe(false);
  });

  it('chooses an option without voting, and lets you change your mind before submitting', async () => {
    const vote = vi.fn(async (): Promise<VoteOutcome> => 'saved');
    const root = await openPoll({ vote });
    option(root, 'Git').click();
    expect(option(root, 'Git').getAttribute('aria-pressed')).toBe('true');
    expect(submit(root).disabled).toBe(false);
    option(root, 'Resume').click();
    expect(option(root, 'Git').getAttribute('aria-pressed')).toBe('false');
    expect(option(root, 'Resume').hasAttribute('data-chosen')).toBe(true);
    expect(vote).not.toHaveBeenCalled();
    expect(root.dataset.stage).toBe('pick');
  });

  it("turns Vote the chosen option's colour", async () => {
    const root = await openPoll();
    option(root, 'Git').click();
    expect(submit(root).dataset.accent).toBe(option(root, 'Git').dataset.accent);
    option(root, 'Resume').click();
    expect(submit(root).dataset.accent).toBe(option(root, 'Resume').dataset.accent);
    expect(option(root, 'Resume').dataset.accent).not.toBe(option(root, 'Git').dataset.accent);
    submit(root).click();
    await vi.waitFor(() => expect(root.dataset.stage).toBe('voted'));
    expect(submit(root).hasAttribute('data-accent')).toBe(false);
  });

  it('says it is sending, and holds the choice still until the answer comes', async () => {
    let answer: (outcome: VoteOutcome) => void = () => undefined;
    const root = await openPoll({ vote: () => new Promise((resolve) => (answer = resolve)) });
    voteFor(root, 'Git');
    expect(submit(root).textContent).toContain(DESKTOP.poll.sending);
    expect(submit(root).disabled).toBe(true);
    option(root, 'Resume').click();
    expect(option(root, 'Git').hasAttribute('data-chosen')).toBe(true);
    answer('saved');
    await vi.waitFor(() => expect(root.dataset.stage).toBe('voted'));
  });

  it('counts a submitted vote once it is saved, shows the results with it marked, and remembers it', async () => {
    const vote = vi.fn(async (): Promise<VoteOutcome> => 'saved');
    const root = await openPoll({ vote });
    voteFor(root, 'Resume');

    expect(vote).toHaveBeenCalledWith(SECOND);
    await vi.waitFor(() => expect(root.dataset.stage).toBe('voted'));
    expect(footer(root)).toBe('5 votes · closes Friday');
    const picked = option(root, 'Resume');
    expect(picked.hasAttribute('data-picked')).toBe(true);
    expect(picked.getAttribute('aria-disabled')).toBe('true');
    expect(picked.getAttribute('style')).toContain('--share: 40%');
    expect(getByText(picked, '40%')).toBeDefined();
    expect(JSON.parse(storage.getItem(PICK_KEY) ?? '')).toEqual({ pollId: POLL.id, optionId: SECOND });
  });

  it('does not vote again once there are results', async () => {
    const vote = vi.fn(async (): Promise<VoteOutcome> => 'saved');
    const root = await openPoll({ vote });
    voteFor(root, 'Git');
    await vi.waitFor(() => expect(root.dataset.stage).toBe('voted'));
    voteFor(root, 'Resume');
    expect(vote).toHaveBeenCalledOnce();
  });

  it('opens on the results when this device already voted', async () => {
    remembered = JSON.stringify({ pollId: POLL.id, optionId: FIRST });
    const root = await openPoll();
    expect(root.dataset.stage).toBe('voted');
    expect(option(root, 'Git').hasAttribute('data-picked')).toBe(true);
  });

  it('says so when there were too many votes from here, keeping the choice to send again', async () => {
    const root = await openPoll({ vote: async () => 'slow_down' });
    voteFor(root, 'Git');
    await vi.waitFor(() => expect(getByText(root, DESKTOP.poll.problems.slowDown)).toBeDefined());
    expect(root.dataset.stage).toBe('pick');
    expect(footer(root)).toBe(`4 votes · closes Friday`);
    expect(storage.getItem(PICK_KEY)).toBeNull();
    expect(option(root, 'Git').hasAttribute('data-chosen')).toBe(true);
    expect(submit(root).disabled).toBe(false);
  });

  it("sends the choice again after a vote that didn't go through", async () => {
    const outcomes: VoteOutcome[] = ['failed', 'saved'];
    const vote = vi.fn(async (): Promise<VoteOutcome> => outcomes.shift() ?? 'saved');
    const root = await openPoll({ vote });
    voteFor(root, 'Git');
    await vi.waitFor(() => expect(getByText(root, DESKTOP.poll.problems.failed)).toBeDefined());
    expect(root.dataset.stage).toBe('pick');
    submit(root).click();
    await vi.waitFor(() => expect(root.dataset.stage).toBe('voted'));
    expect(vote).toHaveBeenNthCalledWith(2, FIRST);
  });

  it('closes and keeps the results without the vote when the poll closed first', async () => {
    const root = await openPoll({ vote: async () => 'closed' });
    voteFor(root, 'Git');
    await vi.waitFor(() => expect(root.dataset.stage).toBe('closed'));
    expect(getByText(root, DESKTOP.poll.problems.closed)).toBeDefined();
    expect(footer(root)).toBe('4 votes · closed');
    expect(option(root, 'Git').hasAttribute('data-picked')).toBe(false);
  });

  it("follows everyone's votes live, and ignores options that aren't this poll's", async () => {
    const root = await openPoll();
    feed?.onVotes({ id: FIRST, votes: 9 });
    feed?.onVotes({ id: '00000000-0000-4000-8000-000000000000', votes: 50 });
    expect(footer(root)).toBe(`10 votes · closes Friday`);
    expect(option(root, 'Git').getAttribute('style')).toContain('--share: 90%');
  });

  it('closes when an admin closes the poll', async () => {
    const root = await openPoll();
    feed?.onClosed();
    expect(root.dataset.stage).toBe('closed');
    expect(footer(root)).toBe('4 votes · closed');
  });

  it('closes by itself when its time comes while the page is open', async () => {
    const soon = { ...POLL, closesAt: new Date(NOW.getTime() + 60_000).toISOString() };
    const root = await openPoll({}, soon);
    expect(root.dataset.stage).toBe('pick');
    vi.advanceTimersByTime(60_000);
    expect(root.dataset.stage).toBe('closed');
  });

  it('opens closed when its time already passed, and still works without live updates', async () => {
    const root = await openPoll({ watch: null, now: () => new Date('2026-12-13T00:00:00Z') });
    expect(root.dataset.stage).toBe('closed');
    expect(footer(root)).toBe('4 votes · closed');
  });
});
