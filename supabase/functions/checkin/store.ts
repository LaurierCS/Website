/**
 * The check-in's database calls, through the four `v2` functions the service role may run (step 23). Every row
 * that comes back is checked here, where it enters, so the handler only sees the types it expects.
 */
import type { CheckinStore, StatusRow, Submitted, SubmitResult } from './handler.ts';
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

export function supabaseStore(rpc: Rpc): CheckinStore {
  return {
    async status() {
      const [row] = await call(rpc, 'checkin_status');
      return row ? toStatusRow(row) : null;
    },

    async recentAttempts(ipHash) {
      const [row] = await call(rpc, 'checkin_recent_attempts', { ip_hash: ipHash });
      if (typeof row?.submits !== 'number' || typeof row.wrong_codes !== 'number') {
        throw new StoreError('checkin_recent_attempts', 'unexpected row');
      }
      return { submits: row.submits, wrongCodes: row.wrong_codes };
    },

    async recordAttempt(ipHash, kind) {
      await call(rpc, 'checkin_record_attempt', { ip_hash: ipHash, kind });
    },

    async submit(checkin: Checkin) {
      const [row] = await call(rpc, 'checkin_submit', {
        code: checkin.code,
        first_name: checkin.firstName,
        last_name: checkin.lastName,
        email: checkin.email,
        source: checkin.source,
      });
      return toSubmitted(row);
    },
  };
}
