// The `hero` Edge Function's database calls, with a stand-in for supabase-js's `rpc` (see hero-rules.test.ts for
// why they're tested here).
import { describe, expect, it, vi } from 'vitest';
import { type Rpc, StoreError } from '../../../../supabase/functions/_shared/rpc.ts';
import { supabaseStore } from '../../../../supabase/functions/hero/store.ts';

/** An `rpc` that answers every call with `data` (or `error`), and remembers what it was asked. */
function answering(data: unknown, error: { message: string; code?: string } | null = null) {
  return vi.fn<Rpc>(async () => ({ data, error }));
}

const IP = 'a'.repeat(64);
const OPTION_ID = '0b9c6a2e-4f1d-4c3a-9e8b-7a6d5c4b3a21';

describe('recentAttempts', () => {
  it('reads the counts for the IP', async () => {
    const rpc = answering([{ votes: 3, strokes: 40 }]);
    expect(await supabaseStore(rpc).recentAttempts(IP)).toEqual({ votes: 3, strokes: 40 });
    expect(rpc).toHaveBeenCalledWith('hero_recent_attempts', { ip_hash: IP });
  });

  it.each([[[]], [[{ votes: '3', strokes: 40 }]], [{ votes: 3, strokes: 40 }]])('refuses %j', async (data) => {
    await expect(supabaseStore(answering(data)).recentAttempts(IP)).rejects.toThrow(StoreError);
  });
});

describe('recordAttempt', () => {
  it('records the kind of try for the IP', async () => {
    const rpc = answering(null);
    await supabaseStore(rpc).recordAttempt(IP, 'draw');
    expect(rpc).toHaveBeenCalledWith('hero_record_attempt', { ip_hash: IP, kind: 'draw' });
  });
});

describe('vote', () => {
  it.each(['saved', 'closed', 'unknown'])('reads %s', async (result) => {
    const rpc = answering(result);
    expect(await supabaseStore(rpc).vote(OPTION_ID)).toBe(result);
    expect(rpc).toHaveBeenCalledWith('hero_vote', { option_id: OPTION_ID });
  });

  it.each(['drawing_off', null, ['saved']])('refuses %j', async (data) => {
    await expect(supabaseStore(answering(data)).vote(OPTION_ID)).rejects.toThrow('hero_vote: unexpected result');
  });
});

describe('draw', () => {
  const STROKE = { tool: 'circle', color: 'blue', size: 3, points: [100, 100, 300, 250] } as const;

  it('sends the stroke as the database saves it, and reads the result', async () => {
    const rpc = answering('drawing_off');
    expect(await supabaseStore(rpc).draw(STROKE)).toBe('drawing_off');
    expect(rpc).toHaveBeenCalledWith('hero_draw', STROKE);
  });

  it('refuses an unexpected result', async () => {
    await expect(supabaseStore(answering('closed')).draw(STROKE)).rejects.toThrow('hero_draw: unexpected result');
  });
});

describe('a refused call', () => {
  it('throws a StoreError with what the database said', async () => {
    const rpc = answering(null, { message: 'permission denied', code: '42501' });
    await expect(supabaseStore(rpc).vote(OPTION_ID)).rejects.toThrow('hero_vote: 42501 permission denied');
  });

  it('works without a code too', async () => {
    const rpc = answering(null, { message: 'fetch failed' });
    await expect(supabaseStore(rpc).recentAttempts(IP)).rejects.toThrow('hero_recent_attempts: fetch failed');
  });
});
