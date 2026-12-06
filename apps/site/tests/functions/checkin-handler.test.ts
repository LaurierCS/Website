// The `checkin` Edge Function's answers, with a stand-in for the database (see checkin-rules.test.ts for why
// they're tested here).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type CheckinStore,
  handleCheckin,
  LIMITS,
  type StatusRow,
  type Submitted,
} from '../../../../supabase/functions/checkin/handler.ts';

const IP = 'a'.repeat(64);

const GAME_NIGHT: StatusRow = {
  title: 'Game Night',
  enabled: true,
  state: 'open',
  opensAt: '2026-12-10T22:45:00Z',
  date: '2026-12-10',
  format: 'in_person',
  buildingCode: 'BA',
  room: '201',
  attendance: 41,
  slug: 'game-night',
};

const ON_LIST = { listNumber: 42, checkedInAt: '2026-12-11T00:02:00Z' } as const;
const submitted = (result: Submitted['result'], more: Partial<Submitted> = {}): Submitted => ({
  result,
  formUrl: null,
  listNumber: null,
  checkedInAt: null,
  ...more,
});

const SUBMIT = {
  action: 'submit',
  code: 'kqrt',
  firstName: 'Sam',
  lastName: 'Rivera',
  username: 'rive1234',
  domain: 'mylaurier.ca',
  source: 'typed',
};

let store: { [K in keyof CheckinStore]: ReturnType<typeof vi.fn<CheckinStore[K]>> };

beforeEach(() => {
  store = {
    status: vi.fn<CheckinStore['status']>(async () => null),
    recentAttempts: vi.fn<CheckinStore['recentAttempts']>(async () => ({ submits: 0, wrongCodes: 0 })),
    recordAttempt: vi.fn<CheckinStore['recordAttempt']>(async () => {}),
    submit: vi.fn<CheckinStore['submit']>(async () => submitted('saved', ON_LIST)),
  };
});

const handle = (body: unknown) => handleCheckin(body, IP, store);

describe('status', () => {
  it('is open while its check-in is open and on, with what the guest list shows, and never the code', async () => {
    store.status.mockResolvedValue(GAME_NIGHT);

    expect(await handle({ action: 'status' })).toEqual({
      status: 200,
      body: {
        state: 'open',
        event: { title: 'Game Night', date: '2026-12-10', format: 'in_person', buildingCode: 'BA', room: '201', attendance: 41 },
      },
    });
  });

  it('is closed with the next event, when its check-in opens and its slug', async () => {
    store.status.mockResolvedValue({ ...GAME_NIGHT, enabled: false, state: 'next' });

    expect((await handle({ action: 'status' })).body).toEqual({
      state: 'closed',
      next: { title: 'Game Night', opensAt: '2026-12-10T22:45:00Z', slug: 'game-night' },
    });
  });

  it('says the next event has no slug when it has none yet', async () => {
    store.status.mockResolvedValue({ ...GAME_NIGHT, state: 'next', slug: null });

    expect((await handle({ action: 'status' })).body).toMatchObject({ next: { slug: null } });
  });

  it.each([
    ['no event is coming up', null],
    ['the event on now has check-in off', { ...GAME_NIGHT, enabled: false }],
    ['the next event has no start time', { ...GAME_NIGHT, state: 'next', opensAt: null }],
  ] as const)('is closed with nothing next when %s', async (_, row) => {
    store.status.mockResolvedValue(row);

    expect((await handle({ action: 'status' })).body).toEqual({ state: 'closed', next: null });
  });
});

describe('submit', () => {
  it('saves a check-in as the database sees it, with their line on the list, and counts the try', async () => {
    expect(await handle(SUBMIT)).toEqual({ status: 200, body: { result: 'saved', ...ON_LIST } });
    expect(store.submit).toHaveBeenCalledWith({
      code: 'KQRT',
      firstName: 'Sam',
      lastName: 'Rivera',
      email: 'rive1234@mylaurier.ca',
      source: 'typed',
    });
    expect(store.recordAttempt.mock.calls).toEqual([[IP, 'submit']]);
  });

  it('says when they are already on the list, with their line from the first time', async () => {
    store.submit.mockResolvedValue(submitted('already', ON_LIST));

    expect((await handle(SUBMIT)).body).toEqual({ result: 'already', ...ON_LIST });
  });

  it('says when check-in has closed', async () => {
    store.submit.mockResolvedValue(submitted('closed'));

    expect((await handle(SUBMIT)).body).toEqual({ result: 'closed' });
  });

  it("sends them to the event's Google Form instead", async () => {
    store.submit.mockResolvedValue(submitted('redirect', { formUrl: 'https://forms.gle/abc' }));

    expect((await handle(SUBMIT)).body).toEqual({ result: 'redirect', url: 'https://forms.gle/abc' });
  });

  it('counts a wrong code against the IP', async () => {
    store.submit.mockResolvedValue(submitted('wrong_code'));

    expect((await handle(SUBMIT)).body).toEqual({ result: 'wrong_code' });
    expect(store.recordAttempt.mock.calls).toEqual([
      [IP, 'submit'],
      [IP, 'wrong_code'],
    ]);
  });

  it("counts a code no event could have as wrong, without asking the database", async () => {
    expect((await handle({ ...SUBMIT, code: 'KQRO' })).body).toEqual({ result: 'wrong_code' });
    expect(store.submit).not.toHaveBeenCalled();
    expect(store.recordAttempt).toHaveBeenCalledWith(IP, 'wrong_code');
  });

  it.each([
    ['wrong codes', { submits: 5, wrongCodes: LIMITS.wrongCodes }],
    ['tries', { submits: LIMITS.submits, wrongCodes: 0 }],
  ])('slows down an IP after too many %s, before looking at the code', async (_, recent) => {
    store.recentAttempts.mockResolvedValue(recent);

    expect(await handle(SUBMIT)).toEqual({ status: 429, body: { result: 'slow_down' } });
    expect(store.submit).not.toHaveBeenCalled();
    expect(store.recordAttempt).not.toHaveBeenCalled();
  });

  it('lets an IP through one try below each limit', async () => {
    store.recentAttempts.mockResolvedValue({ submits: LIMITS.submits - 1, wrongCodes: LIMITS.wrongCodes - 1 });

    expect((await handle(SUBMIT)).body).toEqual({ result: 'saved', ...ON_LIST });
  });

  it('refuses input the page should never send, with what is wrong, and counts nothing', async () => {
    expect(await handle({ ...SUBMIT, username: 'jsmith' })).toEqual({
      status: 400,
      body: { error: 'invalid_input', problems: ['username is not a mylaurier.ca username.'] },
    });
    expect(store.recentAttempts).not.toHaveBeenCalled();
  });

  it('lets a database failure through, for the function to answer as an outage', async () => {
    store.submit.mockRejectedValue(new Error('down'));

    await expect(handle(SUBMIT)).rejects.toThrow('down');
  });
});

describe('a request that is neither', () => {
  it.each([null, 'status', { action: 'delete' }, {}])('is refused: %j', async (body) => {
    expect((await handle(body)).status).toBe(400);
  });
});
