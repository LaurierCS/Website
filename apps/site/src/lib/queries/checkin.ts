/**
 * Whether check-in is open, asked of the `checkin` Edge Function when the page is rendered. The page never reads the
 * check-in tables: only the function can, so it can keep the code to itself.
 */
import { checkinEndpoint, type CheckinStatus, parseCheckinStatus } from '../checkin';
import { loadConfig } from '../config';
import { UnavailableError } from '../errors';

// Long enough for a cold start, short enough that the page doesn't hang at the door.
const STATUS_TIMEOUT_MS = 8000;

/** The function's address, for the page and for the form that sends to it. */
export function getCheckinEndpoint(): string {
  return checkinEndpoint(loadConfig().supabaseUrl);
}

/**
 * Whether check-in is open now, and for which event.
 * @throws UnavailableError when the function can't be reached or answers with something unexpected.
 */
export async function getCheckinStatus(): Promise<CheckinStatus> {
  let response: Response;
  try {
    response = await fetch(getCheckinEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status' }),
      signal: AbortSignal.timeout(STATUS_TIMEOUT_MS),
    });
  } catch (error) {
    throw new UnavailableError('Check-in could not be reached.', { cause: error });
  }
  const status = response.ok ? parseCheckinStatus(await response.json().catch(() => null)) : null;
  if (!status) throw new UnavailableError(`Check-in answered ${response.status} with something unexpected.`);
  return status;
}
