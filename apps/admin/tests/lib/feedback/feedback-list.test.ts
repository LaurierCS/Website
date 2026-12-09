/** Tests feedback response sorting and its edited/live timestamps. */
import {
  isFeedbackEdited,
  isFeedbackJustNow,
  nextFeedbackSort,
  NEWEST_FEEDBACK_FIRST,
  sortFeedback,
} from '../../../src/lib/feedback/feedback-list';
import type { Feedback } from '../../../src/types/feedback';

const makeFeedback = (
  attendanceId: string,
  rating: number,
  createdAt: string,
  extra: Partial<Feedback> = {},
): Feedback => ({
  attendanceId,
  eventId: '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b',
  firstName: attendanceId,
  lastName: 'Guest',
  email: `${attendanceId}@mylaurier.ca`,
  rating,
  comment: null,
  createdAt,
  updatedAt: createdAt,
  ...extra,
});

describe('feedback list', () => {
  const newest = makeFeedback('newest', 2, '2026-12-11T00:02:00.000Z');
  const older = makeFeedback('older', 4.5, '2026-12-10T00:02:00.000Z');

  it('shows newest first and sorts rating when a header is selected', () => {
    const ids = sortFeedback([older, newest], NEWEST_FEEDBACK_FIRST).map((row) => row.attendanceId);
    expect(ids).toEqual(['newest', 'older']);
    const ratingSort = nextFeedbackSort(NEWEST_FEEDBACK_FIRST, 'rating');
    expect(sortFeedback([older, newest], ratingSort).map((row) => row.attendanceId)).toEqual(['newest', 'older']);
  });

  it('toggles a selected sort direction and marks edited and newest rows', () => {
    expect(nextFeedbackSort({ column: 'rating', direction: 'ascending' }, 'rating').direction).toBe('descending');
    const edited = makeFeedback('edited', 3, newest.createdAt, { updatedAt: '2026-12-11T00:03:00.000Z' });
    expect(isFeedbackEdited(edited)).toBe(true);
    expect(isFeedbackJustNow(newest, newest, new Date('2026-12-11T00:02:30.000Z'))).toBe(true);
    expect(isFeedbackJustNow(older, newest, new Date('2026-12-11T00:02:30.000Z'))).toBe(false);
  });
});
