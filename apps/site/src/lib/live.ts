/**
 * The home page's desktop, live in the browser through Supabase Realtime: votes as they come in and the poll
 * closing, strokes saved and taken off the board, the lines people are drawing right now, and how many have the
 * board open. Every change is checked here, where it arrives, so the windows only get typed data.
 *
 * The browser connects with the anon key, which is public by design: it can only read, and Row Level Security
 * decides what. Votes and strokes are never written from here; they go through the `hero` function.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { toStroke, type Stroke } from './doodles';
import { toLiveLine, type LiveLine } from './paint';
import { toOptionVotes, type OptionVotes } from './poll';

/** What the poll's window hears: an option's new vote count, or that an admin closed the poll. */
export type PollFeed = Readonly<{ onVotes: (votes: OptionVotes) => void; onClosed: () => void }>;

/** What the board hears: strokes saved and taken off, others' lines as they draw, and how many have it open. */
export type BoardFeed = Readonly<{
  onDrawn: (stroke: Stroke) => void;
  onRemoved: (id: number) => void;
  onLine: (line: LiveLine) => void;
  onCount: (count: number) => void;
}>;

/** This page on the board's channel: send it the line being drawn, or leave. */
export type BoardLink = Readonly<{ sendLine: (line: LiveLine) => void; leave: () => void }>;

export type Live = Readonly<{
  /** Reports `pollId`'s changes until the returned function is called. */
  watchPoll: (pollId: string, feed: PollFeed) => () => void;
  /** Joins the board's channel, counted as one of the people with it open. */
  joinBoard: (feed: BoardFeed) => BoardLink;
}>;

const removedId = (row: unknown): number | null =>
  typeof row === 'object' && row !== null && 'id' in row && typeof row.id === 'number' ? row.id : null;

const isClosedPoll = (row: unknown): boolean =>
  typeof row === 'object' && row !== null && 'closed_at' in row && row.closed_at !== null;

let shared: Readonly<{ url: string; live: Live }> | null = null;

/** One live connection for the page, however many windows watch: the poll and the board share it. */
export function pageLive(supabaseUrl: string, anonKey: string): Live {
  if (shared?.url !== supabaseUrl) shared = { url: supabaseUrl, live: supabaseLive(supabaseUrl, anonKey) };
  return shared.live;
}

/** Live updates through the project at `supabaseUrl`, connected with its anon key. */
function supabaseLive(supabaseUrl: string, anonKey: string): Live {
  const supabase: SupabaseClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });

  return {
    watchPoll(pollId, feed) {
      const channel = supabase
        .channel(`desktop-poll-${pollId}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'v2', table: 'poll_options', filter: `poll_id=eq.${pollId}` },
          (change) => {
            const votes = toOptionVotes(change.new);
            if (votes) feed.onVotes(votes);
          },
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'v2', table: 'polls', filter: `id=eq.${pollId}` },
          (change) => {
            if (isClosedPoll(change.new)) feed.onClosed();
          },
        )
        .subscribe();
      return () => {
        void supabase.removeChannel(channel);
      };
    },

    joinBoard(feed) {
      const table = { schema: 'v2', table: 'doodle_strokes' };
      const channel = supabase.channel('desktop-board', { config: { broadcast: { self: false } } });
      channel
        .on('postgres_changes', { event: 'INSERT', ...table }, (change) => {
          const stroke = toStroke(change.new);
          if (stroke) feed.onDrawn(stroke);
        })
        // A removed row comes with its id only, which is all the board needs to take it off.
        .on('postgres_changes', { event: 'DELETE', ...table }, (change) => {
          const id = removedId(change.old);
          if (id !== null) feed.onRemoved(id);
        })
        .on('broadcast', { event: 'line' }, ({ payload }) => {
          const line = toLiveLine(payload);
          if (line) feed.onLine(line);
        })
        .on('presence', { event: 'sync' }, () => feed.onCount(Object.keys(channel.presenceState()).length))
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') void channel.track({});
        });
      return {
        sendLine(line) {
          void channel.send({ type: 'broadcast', event: 'line', payload: line });
        },
        leave() {
          void supabase.removeChannel(channel);
        },
      };
    },
  };
}
