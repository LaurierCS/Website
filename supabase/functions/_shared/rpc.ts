/**
 * Calling `v2` database functions from an Edge Function, shared by the functions that use them. Each function's
 * own `store.ts` checks what comes back, where it enters, so its handler only sees the types it expects.
 */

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

export type Row = Readonly<Record<string, unknown>>;

const isRow = (value: unknown): value is Row => typeof value === 'object' && value !== null;

/** What `fn` answered. It throws when the database refused the call. */
async function answer(rpc: Rpc, fn: string, args?: Readonly<Record<string, unknown>>): Promise<unknown> {
  const { data, error } = await rpc(fn, args);
  if (error) throw new StoreError(fn, error.code ? `${error.code} ${error.message}` : error.message);
  return data;
}

/** The rows a function that returns a table answered; it throws on an error or anything but a list of rows. */
export async function callRows(rpc: Rpc, fn: string, args?: Readonly<Record<string, unknown>>): Promise<readonly Row[]> {
  const data = await answer(rpc, fn, args);
  if (data === null) return [];
  if (!Array.isArray(data) || !data.every(isRow)) throw new StoreError(fn, 'expected a list of rows');
  return data;
}

/** The one value a function that returns a single value (like `text`) answered. It throws on an error. */
export function callValue(rpc: Rpc, fn: string, args?: Readonly<Record<string, unknown>>): Promise<unknown> {
  return answer(rpc, fn, args);
}
