/** Checks when this device may first ask whether feedback is open. */
import { FEEDBACK_DELAY_MS } from '../../src/lib/feedback';
import { feedbackNoticeAt } from '../../src/lib/feedback-notice';
import { expect, it } from 'vitest';

const LINE = {
  title: 'Review Session: CP164 Midterm',
  date: '2026-12-05',
  checkedInAt: '2026-12-06T00:02:00Z',
  listNumber: 42,
  feedbackKey: 'sample-key',
};

it('waits 30 minutes after check-in before asking about feedback', () => {
  expect(feedbackNoticeAt(LINE)).toBe(Date.parse(LINE.checkedInAt) + FEEDBACK_DELAY_MS);
});

it('does not ask when there is no feedback key', () => {
  expect(feedbackNoticeAt({ ...LINE, feedbackKey: undefined })).toBeNull();
  expect(feedbackNoticeAt(undefined)).toBeNull();
});
