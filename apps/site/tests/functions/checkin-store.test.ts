// The `checkin` Edge Function's database calls, with a stand-in for supabase-js's `rpc` (see checkin-rules.test.ts
// for why they're tested here).
import { describe, expect, it, vi } from 'vitest';
import { type Rpc, StoreError, supabaseStore } from '../../../../supabase/functions/checkin/store.ts';

/** An `rpc` that answers every call with `data` (or `error`), and remembers what it was asked. */
function answering(data: unknown, error: { message: string; code?: string } | null = null) {
  return vi.fn<Rpc>(async () => ({ data, error }));
}

const STATUS_ROW = {
  title: 'Game Night',
  enabled: true,
  state: 'next',
  opens_at: '2026-12-10T22:45:00+00:00',
  date: '2026-12-10',
  format: 'in_person',
  building_code: 'BA',
  room: null,
  attendance: 0,
  slug: 'game-night',
};

const SAM = { code: 'KQRT', firstName: 'Sam', lastName: 'Rivera', email: 'rive1234@mylaurier.ca', source: 'qr' } as const;
const FEEDBACK_ROW = {
  title: 'Game Night',
  date: '2026-12-10',
  slug: 'game-night',
  category: 'social',
  building_code: 'BA',
  room: '201',
  opens_at: '2026-12-11T00:32:00+00:00',
  closes_at: null,
  state: 'waiting',
  rating: null,
  comment: null,
  updated_at: null,
};

describe('supabaseStore', () => {
  it('reads the status row', async () => {
    const rpc = answering([STATUS_ROW]);

    expect(await supabaseStore(rpc).status()).toEqual({
      title: 'Game Night',
      enabled: true,
      state: 'next',
      opensAt: '2026-12-10T22:45:00+00:00',
      date: '2026-12-10',
      format: 'in_person',
      buildingCode: 'BA',
      room: null,
      attendance: 0,
      slug: 'game-night',
    });
    expect(rpc).toHaveBeenCalledWith('checkin_status', undefined);
  });

  it('has no status when no event is coming up', async () => {
    expect(await supabaseStore(answering([])).status()).toBeNull();
  });

  it('counts recent tries by the hashed IP', async () => {
    const rpc = answering([{ submits: 3, wrong_codes: 1, feedbacks: 2 }]);

    expect(await supabaseStore(rpc).recentAttempts('abc')).toEqual({ submits: 3, wrongCodes: 1, feedbacks: 2 });
    expect(rpc).toHaveBeenCalledWith('checkin_recent_attempts', { ip_hash: 'abc' });
  });

  it('records a try', async () => {
    const rpc = answering(null);

    await supabaseStore(rpc).recordAttempt('abc', 'feedback');
    expect(rpc).toHaveBeenCalledWith('checkin_record_attempt', { ip_hash: 'abc', kind: 'feedback' });
  });

  it('reads their line on the list and when they checked in', async () => {
    const rpc = answering([{ result: 'saved', form_url: null, list_number: 42, checked_in_at: '2026-12-11T00:02:00+00:00' }]);

    expect(await supabaseStore(rpc).submit(SAM, 'hash')).toEqual({
      result: 'saved',
      formUrl: null,
      listNumber: 42,
      checkedInAt: '2026-12-11T00:02:00+00:00',
    });
  });

  it('submits a check-in with the database names, and reads what happened', async () => {
    const rpc = answering([{ result: 'redirect', form_url: 'https://forms.gle/abc', list_number: null, checked_in_at: null }]);

    expect(await supabaseStore(rpc).submit(SAM, 'hash')).toEqual({
      result: 'redirect',
      formUrl: 'https://forms.gle/abc',
      listNumber: null,
      checkedInAt: null,
    });
    expect(rpc).toHaveBeenCalledWith('checkin_submit', {
      code: 'KQRT',
      first_name: 'Sam',
      last_name: 'Rivera',
      email: 'rive1234@mylaurier.ca',
      source: 'qr',
      feedback_key_hash: 'hash',
    });
  });

  it('reads feedback status rows and treats no matching key as unknown', async () => {
    const rpc = answering([FEEDBACK_ROW]);
    expect(await supabaseStore(rpc).feedbackStatus('hash')).toEqual({
      title: 'Game Night',
      date: '2026-12-10',
      slug: 'game-night',
      category: 'social',
      buildingCode: 'BA',
      room: '201',
      opensAt: '2026-12-11T00:32:00+00:00',
      closesAt: null,
      state: 'waiting',
      rating: null,
      comment: null,
      updatedAt: null,
    });
    expect(rpc).toHaveBeenCalledWith('feedback_status', { feedback_key_hash: 'hash' });
    expect(await supabaseStore(answering([])).feedbackStatus('missing')).toBeNull();
  });

  it('reads the scalar feedback submit result', async () => {
    const rpc = answering('not_open_yet');
    expect(await supabaseStore(rpc).feedbackSubmit('hash', 3.5, null)).toBe('not_open_yet');
    expect(rpc).toHaveBeenCalledWith('feedback_submit', { feedback_key_hash: 'hash', rating: 3.5, comment: null });
  });

  it('says which call failed and how', async () => {
    const store = supabaseStore(answering(null, { code: '42501', message: 'permission denied' }));

    const refused = new StoreError('checkin_submit', '42501 permission denied');
    await expect(store.submit(SAM, 'hash')).rejects.toThrow(refused);
  });

  it.each([
    ['a status with an unknown state', 'status', [{ ...STATUS_ROW, state: 'later' }]],
    ['a status without a count', 'status', [{ ...STATUS_ROW, attendance: null }]],
    ['a status with a slug that is not text', 'status', [{ ...STATUS_ROW, slug: 3 }]],
    ['counts that are not numbers', 'recentAttempts', [{ submits: '3', wrong_codes: 0, feedbacks: 0 }]],
    ['feedback counts that are not numbers', 'recentAttempts', [{ submits: 3, wrong_codes: 0, feedbacks: '0' }]],
    ['feedback status with unknown state', 'feedbackStatus', [{ ...FEEDBACK_ROW, state: 'maybe' }]],
    ['feedback status with invalid timestamp', 'feedbackStatus', [{ ...FEEDBACK_ROW, opens_at: 4 }]],
    ['feedback status with invalid rating', 'feedbackStatus', [{ ...FEEDBACK_ROW, rating: '4' }]],
    ['an unknown result', 'submit', [{ result: 'maybe', form_url: null }]],
    ['a redirect without a form', 'submit', [{ result: 'redirect', form_url: null }]],
    ['a form without a redirect', 'submit', [{ result: 'closed', form_url: 'https://forms.gle/abc' }]],
    ['saved without a line', 'submit', [{ result: 'saved', form_url: null, list_number: null, checked_in_at: null }]],
    ['a line without saved', 'submit', [{ result: 'closed', form_url: null, list_number: 3, checked_in_at: null }]],
    ['no row from submit', 'submit', []],
    ['feedback submit with unknown result', 'feedbackSubmit', 'later'],
    ['feedback submit with a row instead of text', 'feedbackSubmit', [{ result: 'saved' }]],
    ['something that is not rows', 'status', { title: 'x' }],
  ] as const)('refuses %s', async (_, method, data) => {
    const store = supabaseStore(answering(data));
    const calls = {
      status: () => store.status(),
      recentAttempts: () => store.recentAttempts('abc'),
      submit: () => store.submit(SAM, 'hash'),
      feedbackStatus: () => store.feedbackStatus('hash'),
      feedbackSubmit: () => store.feedbackSubmit('hash', 4, null),
    };

    await expect(calls[method]()).rejects.toBeInstanceOf(StoreError);
  });
});
