/**
 * What the `hero` Edge Function answers, apart from HTTP itself. The database is passed in, so every answer can be
 * tested without one; `index.ts` passes the real one.
 *
 * `vote` counts one vote for a poll option; the database checks that the poll is still open (`v2.hero_vote`).
 * `draw` saves one stroke on the board; the database checks that drawing is on (`v2.hero_draw`).
 */
import { readStroke, readVote, type Stroke } from './rules.ts';

/** The most of each one IP gets in the database's 10-minute window. A room on campus Wi-Fi can share one IP. */
export const LIMITS = { votes: 60, strokes: 300 } as const;

export type VoteResult = 'saved' | 'closed' | 'unknown';
export type DrawResult = 'saved' | 'drawing_off';

/** The database calls the function makes. Each one throws when the database can't be reached. */
export type HeroStore = Readonly<{
  recentAttempts: (ipHash: string) => Promise<Readonly<{ votes: number; strokes: number }>>;
  recordAttempt: (ipHash: string, kind: 'vote' | 'draw') => Promise<void>;
  vote: (optionId: string) => Promise<VoteResult>;
  draw: (stroke: Stroke) => Promise<DrawResult>;
}>;

export type Reply = Readonly<{ status: number; body: unknown }>;

const invalid = (problems: readonly string[]): Reply => ({ status: 400, body: { error: 'invalid_input', problems } });
const SLOW_DOWN: Reply = { status: 429, body: { result: 'slow_down' } };

/** Answers one request's JSON body, from the visitor whose IP hashes to `ipHash`. */
export async function handleHero(body: unknown, ipHash: string, store: HeroStore): Promise<Reply> {
  if (typeof body !== 'object' || body === null) return { status: 400, body: { error: 'invalid_input' } };
  const fields: Readonly<Record<string, unknown>> = { ...body };

  if (fields.action === 'vote') {
    const read = readVote(fields);
    if (!read.ok) return invalid(read.problems);
    if ((await store.recentAttempts(ipHash)).votes >= LIMITS.votes) return SLOW_DOWN;
    await store.recordAttempt(ipHash, 'vote');
    return { status: 200, body: { result: await store.vote(read.value) } };
  }

  if (fields.action === 'draw') {
    const read = readStroke(fields);
    if (!read.ok) return invalid(read.problems);
    if ((await store.recentAttempts(ipHash)).strokes >= LIMITS.strokes) return SLOW_DOWN;
    await store.recordAttempt(ipHash, 'draw');
    return { status: 200, body: { result: await store.draw(read.value) } };
  }

  return invalid(['action must be vote or draw.']);
}
