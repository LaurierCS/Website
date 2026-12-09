/** Shows the event's average rating and how many checked-in people have responded. */
import { FEEDBACK_LABELS as words } from './feedback-labels';
import { RatingStars } from './RatingStars';

type FeedbackSummaryProps = Readonly<{ ratings: readonly number[]; attendanceCount: number }>;

export function FeedbackSummary({ ratings, attendanceCount }: FeedbackSummaryProps) {
  const average = ratings.length ? ratings.reduce((total, rating) => total + rating, 0) / ratings.length : null;
  const averageText = average === null ? '–' : average.toFixed(1);
  const progress = attendanceCount ? Math.min(100, (ratings.length / attendanceCount) * 100) : 0;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <section aria-label={words.average} className="grid content-start gap-2 rounded-card bg-slate px-5 py-5 sm:px-7 sm:py-6">
        <p className="font-display text-xs font-extrabold tracking-widest text-muted">{words.average}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <strong className="text-4xl font-extrabold tabular-nums">{averageText}</strong>
          {average !== null && <RatingStars rating={average} label={`${average.toFixed(1)} out of 5 stars`} />}
        </div>
        <p className="text-sm text-muted">
          {average === null ? words.noRatings : words.responseOf(ratings.length)}
        </p>
        <p className="mt-1 text-sm font-semibold sm:hidden">
          {averageText} · {words.leftFeedback(ratings.length, attendanceCount)}
        </p>
      </section>
      <section aria-label={words.responses} className="hidden content-start gap-2 rounded-card bg-slate px-5 py-5 sm:grid sm:px-7 sm:py-6">
        <p className="font-display text-xs font-extrabold tracking-widest text-muted">{words.responses}</p>
        <p className="text-3xl font-extrabold tabular-nums">
          {ratings.length} <span className="text-base font-semibold text-muted">{words.checkedIn(attendanceCount)}</span>
        </p>
        <div
          role="progressbar"
          aria-label={words.progress}
          aria-valuemin={0}
          aria-valuemax={attendanceCount || 1}
          aria-valuenow={ratings.length}
          className="h-2 overflow-hidden rounded-full bg-well"
        >
          <span className="block h-full rounded-full bg-pink" style={{ width: `${progress}%` }} />
        </div>
      </section>
    </div>
  );
}
