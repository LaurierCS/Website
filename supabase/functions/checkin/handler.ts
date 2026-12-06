/**
 * What the `checkin` Edge Function answers, apart from HTTP itself. The database is passed in, so every answer can
 * be tested without one; `index.ts` passes the real one.
 *
 * `status` says whether check-in is open, and for which event, never with its code. `submit` checks someone in;
 * the database checks the code, the time and whether they're already on the list (`v2.checkin_submit`).
 */
import { type Checkin, readSubmit } from './rules.ts';

/** The most tries one IP gets in the database's 10-minute window: wrong codes, and tries of any kind. */
export const LIMITS = { wrongCodes: 10, submits: 30 } as const;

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

/** The database calls the function makes. Each one throws when the database can't be reached. */
export type CheckinStore = Readonly<{
  status: () => Promise<StatusRow | null>;
  recentAttempts: (ipHash: string) => Promise<Readonly<{ submits: number; wrongCodes: number }>>;
  recordAttempt: (ipHash: string, kind: 'submit' | 'wrong_code') => Promise<void>;
  submit: (checkin: Checkin) => Promise<Submitted>;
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
  if (fields.action !== 'submit') {
    return { status: 400, body: { error: 'invalid_input', problems: ['action must be status or submit.'] } };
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

  const { result, formUrl, listNumber, checkedInAt } = await store.submit(read.checkin);
  if (result === 'wrong_code') await store.recordAttempt(ipHash, 'wrong_code');
  if (result === 'redirect') return ok({ result, url: formUrl });
  if (result === 'saved' || result === 'already') return ok({ result, listNumber, checkedInAt });
  return ok({ result });
}
