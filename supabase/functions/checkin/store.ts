/**
 * The check-in and feedback database calls, through the `v2` functions the service role may run (step 26). Every
 * row that comes back is checked here, where it enters, so the handler only sees the types it expects.
 */
import type {
  CheckinStore,
  FeedbackResult,
  FeedbackStatusRow,
  StatusRow,
  Submitted,
  SubmitResult,
} from './handler.ts';
import type { Checkin } from './rules.ts';

/** One call to a `v2` database function, as supabase-js makes it: `rpc(name, args)`. */
export type Rpc = (
  fn: string,
  args?: Readonly<Record<string, unknown>>,
) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;

/** The database couldn't be reached, refused the call, or answered with something unexpected. */
export class StoreError extends Error {
  constructor(fn: string, reason: string) {
    super(`${fn}: ${reason}`);
    this.name = 'StoreError';
  }
}

const SUBMIT_RESULTS: readonly SubmitResult[] = ['closed', 'wrong_code', 'redirect', 'already', 'saved'];
const FEEDBACK_RESULTS: readonly FeedbackResult[] = ['saved', 'not_open_yet', 'closed', 'unknown_key'];
const FEEDBACK_STATES: readonly FeedbackStatusRow['state'][] = ['waiting', 'open', 'sent', 'closed'];

function isFeedbackResult(value: unknown): value is FeedbackResult {
  return FEEDBACK_RESULTS.some((known) => known === value);
}

type Row = Readonly<Record<string, unknown>>;

const isRow = (value: unknown): value is Row => typeof value === 'object' && value !== null;

/** The rows a function returned; it throws on an error or anything but a list of rows. */
async function call(rpc: Rpc, fn: string, args?: Readonly<Record<string, unknown>>): Promise<readonly Row[]> {
  const { data, error } = await rpc(fn, args);
  if (error) throw new StoreError(fn, error.code ? `${error.code} ${error.message}` : error.message);
  if (data === null) return [];
  if (!Array.isArray(data) || !data.every(isRow)) throw new StoreError(fn, 'expected a list of rows');
  return data;
}

/** Scalar Postgres functions return a string through supabase-js rather than a row list. */
async function callText(rpc: Rpc, fn: string, args: Readonly<Record<string, unknown>>): Promise<string> {
  const { data, error } = await rpc(fn, args);
  if (error) throw new StoreError(fn, error.code ? `${error.code} ${error.message}` : error.message);
  if (typeof data !== 'string') throw new StoreError(fn, 'expected text result');
  return data;
}

const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === 'string';

function toStatusRow(row: Row): StatusRow {
  const { title, enabled, state, opens_at: opensAt, date, format, building_code: buildingCode, room, attendance, slug } =
    row;
  if (
    typeof title !== 'string' ||
    typeof enabled !== 'boolean' ||
    (state !== 'open' && state !== 'next') ||
    !isTextOrNull(opensAt) ||
    typeof date !== 'string' ||
    (format !== 'in_person' && format !== 'online') ||
    !isTextOrNull(buildingCode) ||
    !isTextOrNull(room) ||
    typeof attendance !== 'number' ||
    !isTextOrNull(slug)
  ) {
    throw new StoreError('checkin_status', 'unexpected row');
  }
  return { title, enabled, state, opensAt, date, format, buildingCode, room, attendance, slug };
}

function toSubmitted(row: Row | undefined): Submitted {
  const result = SUBMIT_RESULTS.find((known) => known === row?.result);
  const { form_url: formUrl = null, list_number: listNumber = null, checked_in_at: checkedInAt = null } = row ?? {};
  // A form comes with a redirect, and only with one; a line and a time come with saved and already, and only them.
  const onList = result === 'saved' || result === 'already';
  const formFits = formUrl === null ? result !== 'redirect' : typeof formUrl === 'string' && result === 'redirect';
  const lineFits = onList
    ? typeof listNumber === 'number' && typeof checkedInAt === 'string'
    : listNumber === null && checkedInAt === null;
  if (!result || !formFits || !lineFits) throw new StoreError('checkin_submit', 'unexpected row');
  return {
    result,
    formUrl: typeof formUrl === 'string' ? formUrl : null,
    listNumber: typeof listNumber === 'number' ? listNumber : null,
    checkedInAt: typeof checkedInAt === 'string' ? checkedInAt : null,
  };
}

function isFeedbackState(value: unknown): value is FeedbackStatusRow['state'] {
  return FEEDBACK_STATES.some((known) => known === value);
}

function toFeedbackStatusRow(row: Row): FeedbackStatusRow {
  const {
    title,
    date,
    slug,
    category,
    building_code: buildingCode,
    room,
    opens_at: opensAt,
    closes_at: closesAt,
    state,
    rating,
    comment,
    updated_at: updatedAt,
  } = row;
  if (
    typeof title !== 'string' ||
    typeof date !== 'string' ||
    typeof category !== 'string' ||
    !isTextOrNull(slug) ||
    !isTextOrNull(buildingCode) ||
    !isTextOrNull(room) ||
    !isTextOrNull(opensAt) ||
    !isTextOrNull(closesAt) ||
    !isFeedbackState(state) ||
    (rating !== null && (typeof rating !== 'number' || !Number.isFinite(rating))) ||
    !isTextOrNull(comment) ||
    !isTextOrNull(updatedAt)
  ) {
    throw new StoreError('feedback_status', 'unexpected row');
  }
  return { title, date, slug, category, buildingCode, room, opensAt, closesAt, state, rating, comment, updatedAt };
}

export function supabaseStore(rpc: Rpc): CheckinStore {
  return {
    async status() {
      const [row] = await call(rpc, 'checkin_status');
      return row ? toStatusRow(row) : null;
    },

    async recentAttempts(ipHash) {
      const [row] = await call(rpc, 'checkin_recent_attempts', { ip_hash: ipHash });
      if (
        typeof row?.submits !== 'number' ||
        typeof row.wrong_codes !== 'number' ||
        typeof row.feedbacks !== 'number'
      ) {
        throw new StoreError('checkin_recent_attempts', 'unexpected row');
      }
      return { submits: row.submits, wrongCodes: row.wrong_codes, feedbacks: row.feedbacks };
    },

    async recordAttempt(ipHash, kind) {
      await call(rpc, 'checkin_record_attempt', { ip_hash: ipHash, kind });
    },

    async submit(checkin: Checkin, feedbackKeyHash) {
      const [row] = await call(rpc, 'checkin_submit', {
        code: checkin.code,
        first_name: checkin.firstName,
        last_name: checkin.lastName,
        email: checkin.email,
        source: checkin.source,
        feedback_key_hash: feedbackKeyHash,
      });
      return toSubmitted(row);
    },

    async feedbackStatus(feedbackKeyHash) {
      const [row] = await call(rpc, 'feedback_status', { feedback_key_hash: feedbackKeyHash });
      return row ? toFeedbackStatusRow(row) : null;
    },

    async feedbackSubmit(feedbackKeyHash, rating, comment) {
      const result = await callText(rpc, 'feedback_submit', {
        feedback_key_hash: feedbackKeyHash,
        rating,
        comment,
      });
      if (!isFeedbackResult(result)) throw new StoreError('feedback_submit', 'unexpected result');
      return result;
    },
  };
}
