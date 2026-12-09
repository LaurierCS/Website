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

export async function readFeedback(endpoint: string, key: string): Promise<FeedbackStatus | null> {
  return parseFeedbackStatus(await request(endpoint, { action: 'feedback_status', key }, [200]));
}

export async function sendFeedback(endpoint: string, key: string, rating: number, comment: string): Promise<FeedbackResult> {
  return parseFeedbackResult(await request(endpoint, { action: 'feedback', key, rating, comment: comment.trim() }, [200, 400, 429]));
}
