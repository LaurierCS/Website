import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BoardFeed, PollFeed } from '../../src/lib/live';
import type { LiveLine } from '../../src/lib/paint';

type Handler = (payload: Readonly<Record<string, unknown>>) => void;
type Listener = Readonly<{ type: string; filter: Readonly<Record<string, unknown>>; handler: Handler }>;

/** Stands in for a Realtime channel: it keeps what was listened for, and what was sent and tracked. */
class FakeChannel {
  readonly listeners: Listener[] = [];
  readonly sent: unknown[] = [];
  tracked = 0;
  presence: Readonly<Record<string, unknown>> = {};

  constructor(readonly name: string) {}

  on(type: string, filter: Readonly<Record<string, unknown>>, handler: Handler) {
    this.listeners.push({ type, filter, handler });
    return this;
  }

  subscribe(onStatus?: (status: string) => void) {
    onStatus?.('SUBSCRIBED');
    return this;
  }

  async track() {
    this.tracked += 1;
  }

  async send(message: unknown) {
    this.sent.push(message);
  }

  presenceState() {
    return this.presence;
  }

  /** Calls the handler listening for `type` that matches `filter`. */
  fire(type: string, filter: Readonly<Record<string, unknown>>, payload: Readonly<Record<string, unknown>>) {
    const listener = this.listeners.find(
      (candidate) =>
        candidate.type === type && Object.entries(filter).every(([key, value]) => candidate.filter[key] === value),
    );
    if (!listener) throw new Error(`Nothing listens for ${type} ${JSON.stringify(filter)}.`);
    listener.handler(payload);
  }
}

const channels: FakeChannel[] = [];
const removed: FakeChannel[] = [];
const createClient = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: (...args: unknown[]) => {
    createClient(...args);
    return {
      channel: (name: string) => {
        const channel = new FakeChannel(name);
        channels.push(channel);
        return channel;
      },
      removeChannel: async (channel: FakeChannel) => {
        removed.push(channel);
      },
    };
  },
}));

const { pageLive } = await import('../../src/lib/live');

const POLL = '7d1f6c1e-0b5a-4c8e-9a51-2f4a8f1e9b10';
const OPTION = '1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b';

beforeEach(() => {
  channels.length = 0;
  removed.length = 0;
});

describe('pageLive', () => {
  it('connects once with the anon key, however many windows watch', () => {
    const first = pageLive('https://one.supabase.co', 'anon-key');
    expect(pageLive('https://one.supabase.co', 'anon-key')).toBe(first);
    expect(createClient).toHaveBeenCalledOnce();
    expect(createClient).toHaveBeenCalledWith('https://one.supabase.co', 'anon-key', {
      auth: { persistSession: false },
    });
  });
});

describe('watchPoll', () => {
  function watch() {
    const feed = { onVotes: vi.fn<PollFeed['onVotes']>(), onClosed: vi.fn<PollFeed['onClosed']>() };
    const stop = pageLive('https://two.supabase.co', 'anon-key').watchPoll(POLL, feed);
    const channel = channels.at(-1);
    if (!channel) throw new Error('No channel was opened.');
    return { feed, stop, channel };
  }

  it("reports this poll's new vote counts, and skips rows it can't read", () => {
    const { feed, channel } = watch();
    const votes = { table: 'poll_options', filter: `poll_id=eq.${POLL}` };
    channel.fire('postgres_changes', votes, { new: { id: OPTION, poll_id: POLL, votes: 5 } });
    channel.fire('postgres_changes', votes, { new: { id: OPTION, votes: 'five' } });
    expect(feed.onVotes.mock.calls).toEqual([[{ id: OPTION, votes: 5 }]]);
  });

  it('reports the poll closing, and not other changes to it', () => {
    const { feed, channel } = watch();
    const poll = { table: 'polls', filter: `id=eq.${POLL}` };
    channel.fire('postgres_changes', poll, { new: { id: POLL, closed_at: null } });
    expect(feed.onClosed).not.toHaveBeenCalled();
    channel.fire('postgres_changes', poll, { new: { id: POLL, closed_at: '2026-12-07T18:00:00Z' } });
    expect(feed.onClosed).toHaveBeenCalledOnce();
  });

  it('stops watching', () => {
    const { stop, channel } = watch();
    stop();
    expect(removed).toContain(channel);
  });
});

describe('joinBoard', () => {
  function join() {
    const feed = {
      onDrawn: vi.fn<BoardFeed['onDrawn']>(),
      onRemoved: vi.fn<BoardFeed['onRemoved']>(),
      onLine: vi.fn<BoardFeed['onLine']>(),
      onCount: vi.fn<BoardFeed['onCount']>(),
    };
    const link = pageLive('https://three.supabase.co', 'anon-key').joinBoard(feed);
    const channel = channels.at(-1);
    if (!channel) throw new Error('No channel was opened.');
    return { feed, link, channel };
  }

  const stroke = { id: 4, tool: 'brush', color: 'pink', size: 6, points: [1, 2, 3, 4] };

  it('reports strokes saved, and skips ones the board cannot draw', () => {
    const { feed, channel } = join();
    channel.fire('postgres_changes', { event: 'INSERT' }, { new: stroke });
    channel.fire('postgres_changes', { event: 'INSERT' }, { new: { ...stroke, size: 99 } });
    expect(feed.onDrawn.mock.calls).toEqual([[stroke]]);
  });

  it('reports a stroke taken off by its id', () => {
    const { feed, channel } = join();
    channel.fire('postgres_changes', { event: 'DELETE' }, { old: { id: 4 } });
    channel.fire('postgres_changes', { event: 'DELETE' }, { old: {} });
    expect(feed.onRemoved.mock.calls).toEqual([[4]]);
  });

  it("reports others' lines, skipping what can't be drawn, and sends this page's", () => {
    const { feed, link, channel } = join();
    const line: LiveLine = { by: 'other', tool: 'brush', color: 'pink', size: 6, points: [1, 2], done: false };
    channel.fire('broadcast', { event: 'line' }, { payload: line });
    channel.fire('broadcast', { event: 'line' }, { payload: { ...line, points: [1] } });
    expect(feed.onLine.mock.calls).toEqual([[line]]);

    link.sendLine(line);
    expect(channel.sent).toEqual([{ type: 'broadcast', event: 'line', payload: line }]);
  });

  it('counts itself in once connected, and reports how many have the board open', () => {
    const { feed, channel } = join();
    expect(channel.tracked).toBe(1);
    channel.presence = { a: [{}], b: [{}], c: [{}] };
    channel.fire('presence', { event: 'sync' }, {});
    expect(feed.onCount).toHaveBeenCalledWith(3);
  });

  it('leaves the board', () => {
    const { link, channel } = join();
    link.leave();
    expect(removed).toContain(channel);
  });
});
