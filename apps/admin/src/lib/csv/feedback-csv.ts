/** The feedback response columns exported for the event's records. */
import type { CsvExport } from './csv-formats';
import type { Feedback } from '../../types/feedback';

type FeedbackColumn = 'first_name' | 'last_name' | 'email' | 'rating' | 'comment' | 'sent_at';

export const feedbackExport: CsvExport<FeedbackColumn, Feedback> = {
  fileName: 'event-feedback',
  columns: ['first_name', 'last_name', 'email', 'rating', 'comment', 'sent_at'],
  toRow: (row) => ({
    first_name: row.firstName,
    last_name: row.lastName,
    email: row.email,
    rating: String(row.rating),
    comment: row.comment ?? '',
    sent_at: row.createdAt,
  }),
};
