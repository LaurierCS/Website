/**
 * The home page's database calls, through the four `hero_*` functions in `v2` the service role may run (step 25).
 * Every answer is checked here, where it enters, so the handler only sees the types it expects.
 */
import { callRows, callValue, type Rpc, StoreError } from '../_shared/rpc.ts';
import type { DrawResult, HeroStore, VoteResult } from './handler.ts';

const VOTE_RESULTS: readonly VoteResult[] = ['saved', 'closed', 'unknown'];
const DRAW_RESULTS: readonly DrawResult[] = ['saved', 'drawing_off'];

/** `answer` as one of `known`, or a StoreError naming `fn`. */
function oneOf<T extends string>(fn: string, known: readonly T[], answer: unknown): T {
  const result = known.find((value) => value === answer);
  if (!result) throw new StoreError(fn, 'unexpected result');
  return result;
}

export function supabaseStore(rpc: Rpc): HeroStore {
  return {
    async recentAttempts(ipHash) {
      const [row] = await callRows(rpc, 'hero_recent_attempts', { ip_hash: ipHash });
      if (typeof row?.votes !== 'number' || typeof row.strokes !== 'number') {
        throw new StoreError('hero_recent_attempts', 'unexpected row');
      }
      return { votes: row.votes, strokes: row.strokes };
    },

    async recordAttempt(ipHash, kind) {
      await callValue(rpc, 'hero_record_attempt', { ip_hash: ipHash, kind });
    },

    async vote(optionId) {
      return oneOf('hero_vote', VOTE_RESULTS, await callValue(rpc, 'hero_vote', { option_id: optionId }));
    },

    async draw({ tool, color, size, points }) {
      const answer = await callValue(rpc, 'hero_draw', { tool, color, size, points });
      return oneOf('hero_draw', DRAW_RESULTS, answer);
    },
  };
}
