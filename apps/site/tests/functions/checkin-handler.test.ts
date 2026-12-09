// The `checkin` Edge Function's answers, with a stand-in for the database (see checkin-rules.test.ts for why
// they're tested here).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type CheckinStore,
  type FeedbackStatusRow,
  handleCheckin,
  LIMITS,
  type StatusRow,
  type Submitted,
} from '../../../../supabase/functions/checkin/handler.ts';
import { hashFeedbackKey } from '../../../../supabase/functions/checkin/feedback-key.ts';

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
const FEEDBACK_ROW: FeedbackStatusRow = {
  title: 'Game Night',
  date: '2026-12-10',
  slug: 'game-night',
  category: 'social',
  buildingCode: 'BA',
  room: '201',
  opensAt: '2026-12-11T00:32:00Z',
  closesAt: '2026-12-14T00:00:00Z',
  state: 'open',
  rating: null,
  comment: null,
  updatedAt: null,
};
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
    recentAttempts: vi.fn<CheckinStore['recentAttempts']>(async () => ({ submits: 0, wrongCodes: 0, feedbacks: 0 })),
    recordAttempt: vi.fn<CheckinStore['recordAttempt']>(async () => {}),
    submit: vi.fn<CheckinStore['submit']>(async () => submitted('saved', ON_LIST)),
    feedbackStatus: vi.fn<CheckinStore['feedbackStatus']>(async () => null),
    feedbackSubmit: vi.fn<CheckinStore['feedbackSubmit']>(async () => 'saved'),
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
    const reply = await handle(SUBMIT);
    expect(reply).toMatchObject({
      status: 200,
      body: { result: 'saved', ...ON_LIST, feedbackKey: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) },
    });
    const feedbackKey = typeof reply.body === 'object' && reply.body !== null && 'feedbackKey' in reply.body
      ? reply.body.feedbackKey
      : undefined;
    expect(typeof feedbackKey).toBe('string');
    expect(store.submit).toHaveBeenCalledWith({
      code: 'KQRT',
      firstName: 'Sam',
      lastName: 'Rivera',
      email: 'rive1234@mylaurier.ca',
      source: 'typed',
    }, await hashFeedbackKey(String(feedbackKey)));
    expect(store.submit.mock.calls[0][1]).not.toBe(feedbackKey);
    expect(store.recordAttempt.mock.calls).toEqual([[IP, 'submit']]);
  });

  it('says when they are already on the list, with their line from the first time', async () => {
    store.submit.mockResolvedValue(submitted('already', ON_LIST));

    const reply = await handle(SUBMIT);
    expect(reply.body).toEqual({ result: 'already', ...ON_LIST });
    expect(reply.body).not.toHaveProperty('feedbackKey');
  });

  it('says when check-in has closed', async () => {
    store.submit.mockResolvedValue(submitted('closed'));

    expect((await handle(SUBMIT)).body).toEqual({ result: 'closed' });
  });

  it('does not return a feedback key for a wrong code', async () => {
    store.submit.mockResolvedValue(submitted('wrong_code'));
    expect((await handle(SUBMIT)).body).toEqual({ result: 'wrong_code' });
  });

  it("sends them to the event's Google Form instead", async () => {
    store.submit.mockResolvedValue(submitted('redirect', { formUrl: 'https://forms.gle/abc' }));

    const reply = await handle(SUBMIT);
    expect(reply.body).toEqual({ result: 'redirect', url: 'https://forms.gle/abc' });
    expect(reply.body).not.toHaveProperty('feedbackKey');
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
    ['wrong codes', { submits: 5, wrongCodes: LIMITS.wrongCodes, feedbacks: 0 }],
    ['tries', { submits: LIMITS.submits, wrongCodes: 0, feedbacks: 0 }],
  ])('slows down an IP after too many %s, before looking at the code', async (_, recent) => {
    store.recentAttempts.mockResolvedValue(recent);

    expect(await handle(SUBMIT)).toEqual({ status: 429, body: { result: 'slow_down' } });
    expect(store.submit).not.toHaveBeenCalled();
    expect(store.recordAttempt).not.toHaveBeenCalled();
  });

  it('lets an IP through one try below each limit', async () => {
    store.recentAttempts.mockResolvedValue({
      submits: LIMITS.submits - 1,
      wrongCodes: LIMITS.wrongCodes - 1,
      feedbacks: 0,
    });

    expect((await handle(SUBMIT)).body).toMatchObject({
      result: 'saved', ...ON_LIST, feedbackKey: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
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

describe('feedback_status', () => {
  it.each(['waiting', 'open', 'sent', 'closed'] as const)('returns the %s response state', async (state) => {
    store.feedbackStatus.mockResolvedValue({ ...FEEDBACK_ROW, state, opensAt: null, closesAt: null });
    const reply = await handle({ action: 'feedback_status', key: 'secret-key' });
    expect(reply.body).toMatchObject({
      state,
      event: {
        title: 'Game Night',
        date: '2026-12-10',
        slug: 'game-night',
        category: 'social',
        buildingCode: 'BA',
        room: '201',
      },
      opensAt: null,
      closesAt: null,
    });
    expect(store.feedbackStatus).toHaveBeenCalledWith(await hashFeedbackKey('secret-key'));
    expect(store.recordAttempt).not.toHaveBeenCalled();
  });

  it('answers unknown without exposing the key when no row matches', async () => {
    expect((await handle({ action: 'feedback_status', key: 'made-up' })).body).toEqual({ state: 'unknown' });
    expect(store.recordAttempt).not.toHaveBeenCalled();
  });

  it('rejects a missing key', async () => {
    expect(await handle({ action: 'feedback_status' })).toEqual({
      status: 400, body: { error: 'invalid_input', problems: ['key is required.'] },
    });
  });
});

describe('feedback', () => {
  const feedback = { action: 'feedback', key: 'secret-key', rating: 3.5, comment: 'nice event' };

  it.each(['saved', 'not_open_yet', 'closed', 'unknown_key'] as const)('returns the %s result', async (result) => {
    store.feedbackSubmit.mockResolvedValue(result);
    expect((await handle(feedback)).body).toEqual({ result });
    expect(store.feedbackSubmit).toHaveBeenCalledWith(await hashFeedbackKey('secret-key'), 3.5, 'nice event');
    expect(store.feedbackSubmit.mock.calls[0][0]).not.toBe('secret-key');
    expect(store.recordAttempt).toHaveBeenCalledWith(IP, 'feedback');
  });

  it('rejects invalid input before reading limits or writing', async () => {
    expect((await handle({ ...feedback, rating: 0 })).status).toBe(400);
    expect(store.recentAttempts).not.toHaveBeenCalled();
    expect(store.feedbackSubmit).not.toHaveBeenCalled();
  });

  it('slows down at 60 feedbacks without submitting or recording another attempt', async () => {
    store.recentAttempts.mockResolvedValue({ submits: 0, wrongCodes: 0, feedbacks: LIMITS.feedbacks });
    expect(await handle(feedback)).toEqual({ status: 429, body: { result: 'slow_down' } });
    expect(store.feedbackSubmit).not.toHaveBeenCalled();
    expect(store.recordAttempt).not.toHaveBeenCalled();
  });
});

describe('an unknown action', () => {
  it.each([null, 'status', { action: 'delete' }, {}])('is refused: %j', async (body) => {
    const reply = await handle(body);
    expect(reply.status).toBe(400);
    if (typeof body === 'object' && body !== null && 'action' in body) {
      const problem = 'action must be status, submit, feedback_status or feedback.';
      expect(reply.body).toEqual({ error: 'invalid_input', problems: [problem] });
    }
  });
});
