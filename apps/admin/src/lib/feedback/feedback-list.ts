/** Sorts feedback for the newest-first table and the sortable response columns. */
import type { Feedback } from '../../types/feedback';

export const FEEDBACK_SORT_COLUMNS = ['rating', 'comment', 'firstName', 'lastName', 'email', 'createdAt'] as const;
export type FeedbackSortColumn = (typeof FEEDBACK_SORT_COLUMNS)[number];
export type FeedbackSort = Readonly<{ column: FeedbackSortColumn; direction: 'ascending' | 'descending' }>;
export const NEWEST_FEEDBACK_FIRST: FeedbackSort = { column: 'createdAt', direction: 'descending' };

const FEEDBACK_COLLATOR = new Intl.Collator('en-CA', { sensitivity: 'base', numeric: true });

export function nextFeedbackSort(current: FeedbackSort, column: FeedbackSortColumn): FeedbackSort {
  if (current.column === column) {
    return { column, direction: current.direction === 'ascending' ? 'descending' : 'ascending' };
  }
  return column === 'createdAt' ? NEWEST_FEEDBACK_FIRST : { column, direction: 'ascending' };
}

export function sortFeedback(rows: readonly Feedback[], sort: FeedbackSort): Feedback[] {
  const sign = sort.direction === 'ascending' ? 1 : -1;
  const newestFirst = (a: Feedback, b: Feedback) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
  return [...rows].sort((a, b) => {
    const left = sort.column === 'comment' ? a.comment ?? '' : a[sort.column];
    const right = sort.column === 'comment' ? b.comment ?? '' : b[sort.column];
    const order =
      sort.column === 'rating'
        ? Number(left) - Number(right)
        : sort.column === 'createdAt'
          ? -newestFirst(a, b)
          : FEEDBACK_COLLATOR.compare(String(left), String(right));
    return order * sign || newestFirst(a, b);
  });
}

/** The newest response gets the short live status while its timestamp is still in the last minute. */
export function isFeedbackJustNow(feedback: Feedback, newest: Feedback | undefined, now: Date): boolean {
  return feedback.attendanceId === newest?.attendanceId && now.getTime() - Date.parse(feedback.createdAt) < 60_000;
}

export function isFeedbackEdited(feedback: Feedback): boolean {
  return Date.parse(feedback.updatedAt) > Date.parse(feedback.createdAt);
}
