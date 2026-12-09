/**
 * What the `checkin` Edge Function answers, apart from HTTP itself. The database is passed in, so every answer can
 * be tested without one; `index.ts` passes the real one.
 *
 * `status` and `submit` handle check-in; `feedback_status` and `feedback` read and save a response. The database
 * checks codes, times, existing attendees and feedback windows through its `v2` functions.
 */
import { type Checkin, readFeedback, readKey, readSubmit } from './rules.ts';
import { hashFeedbackKey, newFeedbackKey } from './feedback-key.ts';

/** Per-IP tries in the database's 10-minute window; 60 feedback sends allows a room on shared campus Wi-Fi. */
export const LIMITS = { wrongCodes: 10, submits: 30, feedbacks: 60 } as const;

/** The event check-in is about right now, as `v2.checkin_status()` returns it. */
export type StatusRow = Readonly<{
  title: string;
  enabled: boolean;
  state: 'open' | 'next';
  opensAt: string | null;
  /** `YYYY-MM-DD`. */
  date: string;
  format: 'in_person' | 'online';
  buildingCode: string | null;
  room: string | null;
  /** How many are on its list. */
  attendance: number;
  /** Its page's link name (lauriercs.org/events/<slug>), or null until it has one. */
  slug: string | null;
}>;

export type SubmitResult = 'closed' | 'wrong_code' | 'redirect' | 'already' | 'saved';

/** What `v2.checkin_submit` did: a form only with `redirect`, a line and time only with `saved` and `already`. */
export type Submitted = Readonly<{
  result: SubmitResult;
  formUrl: string | null;
  listNumber: number | null;
  checkedInAt: string | null;
}>;

/** Feedback data attached to one check-in, as returned by `v2.feedback_status`. */
export type FeedbackStatusRow = Readonly<{
  title: string;
  date: string;
  slug: string | null;
  category: string;
  buildingCode: string | null;
  room: string | null;
  opensAt: string | null;
  closesAt: string | null;
  state: 'waiting' | 'open' | 'sent' | 'closed';
  rating: number | null;
  comment: string | null;
  updatedAt: string | null;
}>;

export type FeedbackResult = 'saved' | 'not_open_yet' | 'closed' | 'unknown_key';

/** The database calls the function makes. Each one throws when the database can't be reached. */
export type CheckinStore = Readonly<{
  status: () => Promise<StatusRow | null>;
  recentAttempts: (ipHash: string) => Promise<Readonly<{ submits: number; wrongCodes: number; feedbacks: number }>>;
  recordAttempt: (ipHash: string, kind: 'submit' | 'wrong_code' | 'feedback') => Promise<void>;
  submit: (checkin: Checkin, feedbackKeyHash: string) => Promise<Submitted>;
  feedbackStatus: (feedbackKeyHash: string) => Promise<FeedbackStatusRow | null>;
  feedbackSubmit: (feedbackKeyHash: string, rating: number, comment: string | null) => Promise<FeedbackResult>;
}>;

export type Reply = Readonly<{ status: number; body: unknown }>;

const ok = (body: unknown): Reply => ({ status: 200, body });

/**
 * Open while the event's window is open and check-in is on, with what the guest list shows: the event's day and
 * place, and how many are on it. Otherwise closed, with the next event if there is one, and its slug so the page
 * can link to it.
 */
export function toStatus(row: StatusRow | null): unknown {
  if (row?.state === 'open' && row.enabled) {
    const { title, date, format, buildingCode, room, attendance } = row;
    return { state: 'open', event: { title, date, format, buildingCode, room, attendance } };
  }
  // An event on now with check-in off has no "next" to wait for; neither does one with no start time yet.
  const next = row?.state === 'next' && row.opensAt ? { title: row.title, opensAt: row.opensAt, slug: row.slug } : null;
  return { state: 'closed', next };
}

/** Answers one request's JSON body, from the visitor whose IP hashes to `ipHash`. */
export async function handleCheckin(body: unknown, ipHash: string, store: CheckinStore): Promise<Reply> {
  if (typeof body !== 'object' || body === null) return { status: 400, body: { error: 'invalid_input' } };
  const fields: Readonly<Record<string, unknown>> = { ...body };

  if (fields.action === 'status') return ok(toStatus(await store.status()));
  if (fields.action === 'feedback_status') {
    const read = readKey(fields);
    if (read.kind === 'invalid') return { status: 400, body: { error: 'invalid_input', problems: read.problems } };
    const row = await store.feedbackStatus(await hashFeedbackKey(read.key));
    if (!row) return ok({ state: 'unknown' });
    const { title, date, slug, category, buildingCode, room } = row;
    return ok({
      state: row.state,
      event: { title, date, slug, category, buildingCode, room },
      opensAt: row.opensAt,
      closesAt: row.closesAt,
      rating: row.rating,
      comment: row.comment,
      updatedAt: row.updatedAt,
    });
  }
  if (fields.action === 'feedback') {
    const read = readFeedback(fields);
    if (read.kind === 'invalid') return { status: 400, body: { error: 'invalid_input', problems: read.problems } };
    const recent = await store.recentAttempts(ipHash);
    if (recent.feedbacks >= LIMITS.feedbacks) return { status: 429, body: { result: 'slow_down' } };
    await store.recordAttempt(ipHash, 'feedback');
    const result = await store.feedbackSubmit(await hashFeedbackKey(read.key), read.rating, read.comment);
    return ok({ result });
  }
  if (fields.action !== 'submit') {
    const problem = 'action must be status, submit, feedback_status or feedback.';
    return { status: 400, body: { error: 'invalid_input', problems: [problem] } };
  }

  const read = readSubmit(fields);
  if (read.kind === 'invalid') return { status: 400, body: { error: 'invalid_input', problems: read.problems } };

  // Counted before the code is looked at, so someone guessing codes is stopped whatever they send.
  const recent = await store.recentAttempts(ipHash);
  if (recent.submits >= LIMITS.submits || recent.wrongCodes >= LIMITS.wrongCodes) {
    return { status: 429, body: { result: 'slow_down' } };
  }
  await store.recordAttempt(ipHash, 'submit');

  if (read.kind === 'wrong_code') {
    await store.recordAttempt(ipHash, 'wrong_code');
    return ok({ result: 'wrong_code' });
  }

  const feedbackKey = newFeedbackKey();
  const feedbackKeyHash = await hashFeedbackKey(feedbackKey);
  const { result, formUrl, listNumber, checkedInAt } = await store.submit(read.checkin, feedbackKeyHash);
  if (result === 'wrong_code') await store.recordAttempt(ipHash, 'wrong_code');
  if (result === 'redirect') return ok({ result, url: formUrl });
  if (result === 'saved') return ok({ result, listNumber, checkedInAt, feedbackKey });
  if (result === 'already') return ok({ result, listNumber, checkedInAt });
  return ok({ result });
}
