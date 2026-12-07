// The `hero` Edge Function's answers, with a stand-in for the database (see hero-rules.test.ts for why they're
// tested here).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleHero, type HeroStore, LIMITS } from '../../../../supabase/functions/hero/handler.ts';

const IP = 'a'.repeat(64);
const OPTION_ID = '0b9c6a2e-4f1d-4c3a-9e8b-7a6d5c4b3a21';
const VOTE = { action: 'vote', optionId: OPTION_ID };
const DRAW = { action: 'draw', tool: 'line', color: 'yellow', size: 6, points: [[0, 0], [500, 500]] };

let recent: { votes: number; strokes: number };
let store: { [K in keyof HeroStore]: ReturnType<typeof vi.fn<HeroStore[K]>> };

beforeEach(() => {
  recent = { votes: 0, strokes: 0 };
  store = {
    recentAttempts: vi.fn<HeroStore['recentAttempts']>(async () => recent),
    recordAttempt: vi.fn<HeroStore['recordAttempt']>(async () => undefined),
    vote: vi.fn<HeroStore['vote']>(async () => 'saved'),
    draw: vi.fn<HeroStore['draw']>(async () => 'saved'),
  };
});

describe('handleHero', () => {
  it.each([null, 'vote', 42])('refuses %j as a body', async (body) => {
    expect(await handleHero(body, IP, store)).toEqual({ status: 400, body: { error: 'invalid_input' } });
  });

  it('refuses an unknown action', async () => {
    expect(await handleHero({ action: 'erase_all' }, IP, store)).toEqual({
      status: 400,
      body: { error: 'invalid_input', problems: ['action must be vote or draw.'] },
    });
  });

  describe('vote', () => {
    it('counts the vote and records the try against the IP', async () => {
      expect(await handleHero(VOTE, IP, store)).toEqual({ status: 200, body: { result: 'saved' } });
      expect(store.recordAttempt).toHaveBeenCalledWith(IP, 'vote');
      expect(store.vote).toHaveBeenCalledWith(OPTION_ID);
    });

    it.each(['closed', 'unknown'] as const)('passes on %s from the database', async (result) => {
      store.vote.mockResolvedValue(result);
      expect(await handleHero(VOTE, IP, store)).toEqual({ status: 200, body: { result } });
    });

    it('refuses a bad option id before touching the database', async () => {
      const reply = await handleHero({ action: 'vote', optionId: 'react' }, IP, store);
      expect(reply.status).toBe(400);
      expect(store.recentAttempts).not.toHaveBeenCalled();
    });

    it('slows down an IP at the vote limit, without counting the vote', async () => {
      recent = { votes: LIMITS.votes, strokes: 0 };
      expect(await handleHero(VOTE, IP, store)).toEqual({ status: 429, body: { result: 'slow_down' } });
      expect(store.recordAttempt).not.toHaveBeenCalled();
      expect(store.vote).not.toHaveBeenCalled();
    });

    it('lets an IP at the stroke limit still vote', async () => {
      recent = { votes: 0, strokes: LIMITS.strokes };
      expect(await handleHero(VOTE, IP, store)).toEqual({ status: 200, body: { result: 'saved' } });
    });
  });

  describe('draw', () => {
    it('saves the stroke and records the try against the IP', async () => {
      expect(await handleHero(DRAW, IP, store)).toEqual({ status: 200, body: { result: 'saved' } });
      expect(store.recordAttempt).toHaveBeenCalledWith(IP, 'draw');
      expect(store.draw).toHaveBeenCalledWith({ tool: 'line', color: 'yellow', size: 6, points: [0, 0, 500, 500] });
    });

    it('passes on drawing_off from the database', async () => {
      store.draw.mockResolvedValue('drawing_off');
      expect(await handleHero(DRAW, IP, store)).toEqual({ status: 200, body: { result: 'drawing_off' } });
    });

    it('refuses a bad stroke with its problems, before touching the database', async () => {
      expect(await handleHero({ ...DRAW, size: 99 }, IP, store)).toEqual({
        status: 400,
        body: { error: 'invalid_input', problems: ['size must be a whole number from 1 to 24.'] },
      });
      expect(store.recentAttempts).not.toHaveBeenCalled();
    });

    it('slows down an IP at the stroke limit, without saving the stroke', async () => {
      recent = { votes: 0, strokes: LIMITS.strokes };
      expect(await handleHero(DRAW, IP, store)).toEqual({ status: 429, body: { result: 'slow_down' } });
      expect(store.recordAttempt).not.toHaveBeenCalled();
      expect(store.draw).not.toHaveBeenCalled();
    });
  });

  it('lets a database failure through, for index.ts to answer as an outage', async () => {
    store.recentAttempts.mockRejectedValue(new Error('offline'));
    await expect(handleHero(DRAW, IP, store)).rejects.toThrow('offline');
  });
});
