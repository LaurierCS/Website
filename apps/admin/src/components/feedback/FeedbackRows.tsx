/** Feedback responses as large, tappable rows on phones, using the shared door-list row container. */
import { clubTime } from '../../lib/time/dates';
import { isFeedbackEdited, isFeedbackJustNow } from '../../lib/feedback/feedback-list';
import type { Feedback } from '../../types/feedback';
import { DoorListRows } from '../checkin/DoorListRows';
import { FEEDBACK_LABELS as words } from './feedback-labels';
import { RatingStars } from './RatingStars';

export function FeedbackRows({ rows, newest, now, onComment }: {
  rows: readonly Feedback[];
  newest: Feedback | undefined;
  now: Date;
  onComment: (feedback: Feedback) => void;
}) {
  return (
    <DoorListRows
      rows={rows}
      rowKey={(feedback) => feedback.attendanceId}
      rowClassName={() => 'border-t border-deep/40 px-3 py-3'}
      renderRow={(feedback) => {
        const edited = isFeedbackEdited(feedback);
        const justNow = isFeedbackJustNow(feedback, newest, now);
        const comment = feedback.comment ?? words.noComment;
        return (
          <div className="grid min-w-0 gap-1">
            <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold">
              <RatingStars rating={feedback.rating} />
              <span>
                {feedback.rating} · {clubTime(feedback.createdAt)}
                {edited && ` ${words.edited}`}
                {justNow && ` ${words.justNow}`}
              </span>
            </div>
            {feedback.comment ? (
              <button type="button" onClick={() => onComment(feedback)} className="w-fit max-w-full cursor-pointer truncate text-left text-sm text-text-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink" aria-label={`Read comment by ${feedback.firstName} ${feedback.lastName}`}>
                {feedback.comment}
              </button>
            ) : <p className="text-sm text-muted">{comment}</p>}
            <p className="truncate text-xs text-muted">{feedback.firstName} {feedback.lastName} · {feedback.email.split('@')[0]}</p>
          </div>
        );
      }}
    />
  );
}
