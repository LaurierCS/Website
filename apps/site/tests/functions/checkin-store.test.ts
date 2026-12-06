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
    const rpc = answering([{ submits: 3, wrong_codes: 1 }]);

    expect(await supabaseStore(rpc).recentAttempts('abc')).toEqual({ submits: 3, wrongCodes: 1 });
    expect(rpc).toHaveBeenCalledWith('checkin_recent_attempts', { ip_hash: 'abc' });
  });

  it('records a try', async () => {
    const rpc = answering(null);

    await supabaseStore(rpc).recordAttempt('abc', 'wrong_code');
    expect(rpc).toHaveBeenCalledWith('checkin_record_attempt', { ip_hash: 'abc', kind: 'wrong_code' });
  });

  it('reads their line on the list and when they checked in', async () => {
    const rpc = answering([{ result: 'saved', form_url: null, list_number: 42, checked_in_at: '2026-12-11T00:02:00+00:00' }]);

    expect(await supabaseStore(rpc).submit(SAM)).toEqual({
      result: 'saved',
      formUrl: null,
      listNumber: 42,
      checkedInAt: '2026-12-11T00:02:00+00:00',
    });
  });

  it('submits a check-in with the database names, and reads what happened', async () => {
    const rpc = answering([{ result: 'redirect', form_url: 'https://forms.gle/abc', list_number: null, checked_in_at: null }]);

    expect(await supabaseStore(rpc).submit(SAM)).toEqual({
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
    });
  });

  it('says which call failed and how', async () => {
    const store = supabaseStore(answering(null, { code: '42501', message: 'permission denied' }));

    await expect(store.submit(SAM)).rejects.toThrow(new StoreError('checkin_submit', '42501 permission denied'));
  });

  it.each([
    ['a status with an unknown state', 'status', [{ ...STATUS_ROW, state: 'later' }]],
    ['a status without a count', 'status', [{ ...STATUS_ROW, attendance: null }]],
    ['a status with a slug that is not text', 'status', [{ ...STATUS_ROW, slug: 3 }]],
    ['counts that are not numbers', 'recentAttempts', [{ submits: '3', wrong_codes: 0 }]],
    ['an unknown result', 'submit', [{ result: 'maybe', form_url: null }]],
    ['a redirect without a form', 'submit', [{ result: 'redirect', form_url: null }]],
    ['a form without a redirect', 'submit', [{ result: 'closed', form_url: 'https://forms.gle/abc' }]],
    ['saved without a line', 'submit', [{ result: 'saved', form_url: null, list_number: null, checked_in_at: null }]],
    ['a line without saved', 'submit', [{ result: 'closed', form_url: null, list_number: 3, checked_in_at: null }]],
    ['no row from submit', 'submit', []],
    ['something that is not rows', 'status', { title: 'x' }],
  ] as const)('refuses %s', async (_, method, data) => {
    const store = supabaseStore(answering(data));
    const calls = { status: () => store.status(), recentAttempts: () => store.recentAttempts('abc'), submit: () => store.submit(SAM) };

    await expect(calls[method]()).rejects.toBeInstanceOf(StoreError);
  });
});
