/** The device-clock deadline after which a remembered check-in can ask whether feedback is open. */
import { FEEDBACK_DELAY_MS } from './feedback';
import type { RememberedLine } from './checkin';

/** When this check-in may first ask the function about feedback, or null without a usable key and timestamp. */
export function feedbackNoticeAt(line: RememberedLine | undefined): number | null {
  if (!line?.feedbackKey) return null;
  const checkedInAt = Date.parse(line.checkedInAt);
  return Number.isFinite(checkedInAt) ? checkedInAt + FEEDBACK_DELAY_MS : null;
}
