/**
 * Reading, starting and closing the home page's polls in Supabase v2, and watching the votes come in live. Rows
 * are checked and turned into `Poll`s here, once, so pages get typed data. Anyone can read polls; only admins can
 * start or close one, through the database functions from step 25.
 */
import { z } from 'zod';
import { type NewPoll, type Poll, PollSchema } from '../../types/poll';
import { UnavailableError } from '../server/errors';
import { getSupabase } from '../server/supabase';

// `poll_open` is a field the database works out on each poll.
const COLUMNS = 'id, question, closes_at, closed_at, created_at, poll_open, poll_options(id, position, label, votes)';

/** How many polls the Home page shows: the one open now and the recent past ones. */
export const POLLS_SHOWN = 20;

const v2 = () => getSupabase().schema('v2');

const PollRowSchema = z.object({
  id: z.string(),
  question: z.string(),
  closes_at: z.string(),
  closed_at: z.string().nullable(),
  created_at: z.string(),
  poll_open: z.boolean(),
  poll_options: z.array(z.object({ id: z.string(), position: z.number(), label: z.string(), votes: z.number() })),
});

/**
 * The newest polls first, each with its options in order. A row that doesn't fit `Poll` is left out and logged,
 * so one bad row can't hide the rest.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listPolls(): Promise<readonly Poll[]> {
  const { data, error } = await v2()
    .from('polls')
    .select(COLUMNS)
    .order('created_at', { ascending: false })
    .limit(POLLS_SHOWN);
  if (error) throw new UnavailableError("The polls couldn't be loaded.", { cause: error });
  return data.flatMap((row) => toPoll(row) ?? []);
}

/**
 * Starts a poll, closing the one that was open in the same step, and returns the new poll's id.
 * @throws UnavailableError when it could not be started (Supabase down, or the database refused it).
 */
export async function startPoll(poll: NewPoll): Promise<string> {
  const { data, error } = await v2().rpc('start_poll', {
    question: poll.question,
    options: [...poll.options],
    closes_at: poll.closesAt,
  });
  const id = z.uuid().safeParse(data);
  if (error || !id.success) throw new UnavailableError("The poll couldn't be started.", { cause: error ?? id.error });
  return id.data;
}

/**
 * Closes a poll before its close date. A poll that someone else already closed stays closed, so that isn't a
 * failure.
 * @throws UnavailableError when it could not be closed.
 */
export async function closePoll(pollId: string): Promise<void> {
  const { data, error } = await v2().rpc('close_poll', { poll_id: pollId });
  if (error || typeof data !== 'number') throw new UnavailableError("The poll couldn't be closed.", { cause: error });
}

/**
 * Calls `onChange` whenever a poll starts or closes or a vote comes in, from anyone, until the returned function is
 * called.
 */
export function watchPolls(onChange: () => void): () => void {
  const supabase = getSupabase();
  const channel = supabase
    .channel('home-polls')
    .on('postgres_changes', { event: '*', schema: 'v2', table: 'polls' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'v2', table: 'poll_options' }, onChange)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

function toPoll(row: unknown): Poll | null {
  const columns = PollRowSchema.safeParse(row);
  const parsed = columns.success
    ? PollSchema.safeParse({
        id: columns.data.id,
        question: columns.data.question,
        closesAt: columns.data.closes_at,
        closedAt: columns.data.closed_at,
        createdAt: columns.data.created_at,
        open: columns.data.poll_open,
        options: columns.data.poll_options.toSorted((a, b) => a.position - b.position),
      })
    : columns;
  if (parsed.success) return parsed.data;
  const id = typeof row === 'object' && row !== null && 'id' in row ? row.id : undefined;
  const problems = parsed.error.issues.map((issue) => issue.path.join('.'));
  console.warn('polls.row_skipped', { id, problems });
  return null;
}
