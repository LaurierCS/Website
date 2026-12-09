/** Calls the public check-in function for feedback and checks its replies. */
import { parseFeedbackResult, parseFeedbackStatus, type FeedbackResult, type FeedbackStatus } from '../feedback';

async function request(endpoint: string, body: object, statuses: readonly number[]): Promise<unknown> {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    return statuses.includes(response.status) ? await response.json() : null;
  } catch {
    return null;
  }
}

/** Where this device's feedback key stands, or null when the function can't be reached. */
export async function readFeedback(endpoint: string, key: string): Promise<FeedbackStatus | null> {
  const body = await request(endpoint, { action: 'feedback_status', key }, [200]);
  return parseFeedbackStatus(body);
}

/** Sends or replaces the answer. 400 and 429 carry a reason the page shows, so they are read like a 200. */
export async function sendFeedback(
  endpoint: string,
  key: string,
  rating: number,
  comment: string,
): Promise<FeedbackResult> {
  const answer = { action: 'feedback', key, rating, comment: comment.trim() };
  const body = await request(endpoint, answer, [200, 400, 429]);
  return parseFeedbackResult(body);
}
