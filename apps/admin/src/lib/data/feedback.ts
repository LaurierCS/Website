/** Reads and watches an event's named feedback; database rows are checked once before they reach the UI. */
import { z } from 'zod';
import { FeedbackSchema, type Feedback } from '../../types/feedback';
import { UnavailableError } from '../server/errors';
import { getSupabase } from '../server/supabase';

const FEEDBACK_COLUMNS =
  'attendance_id,event_id,rating,comment,created_at,updated_at,event_attendance(first_name,last_name,email)';

const FeedbackRowSchema = z.object({
  attendance_id: z.uuid(),
  event_id: z.uuid(),
  rating: z.number(),
  comment: z.string().nullable(),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
  event_attendance: z.object({ first_name: z.string(), last_name: z.string(), email: z.string() }),
});

/** An event's responses, newest first. Invalid rows are left out so one malformed row can't hide the rest. */
export async function listFeedback(eventId: string): Promise<readonly Feedback[]> {
  if (!z.uuid().safeParse(eventId).success) return [];
  const { data, error } = await getSupabase()
    .schema('v2')
    .from('event_feedback')
    .select(FEEDBACK_COLUMNS)
    .eq('event_id', eventId)
    .order('created_at', { ascending: false });
  if (error) throw new UnavailableError('Feedback could not be loaded.', { cause: error });
  return data.flatMap((row) => toFeedback(row) ?? []);
}

/**
 * Refresh the event after a response is added or edited. Refetching supplies its joined name and replaces by
 * attendance id.
 */
export function watchFeedback(eventId: string, onChange: () => void): () => void {
  const supabase = getSupabase();
  const channel = supabase
    .channel(`event-feedback-${eventId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'v2', table: 'event_feedback', filter: `event_id=eq.${eventId}` },
      onChange,
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

function toFeedback(row: unknown): Feedback | null {
  const columns = FeedbackRowSchema.safeParse(row);
  const parsed = columns.success
    ? FeedbackSchema.safeParse({
        attendanceId: columns.data.attendance_id,
        eventId: columns.data.event_id,
        firstName: columns.data.event_attendance.first_name,
        lastName: columns.data.event_attendance.last_name,
        email: columns.data.event_attendance.email,
        rating: columns.data.rating,
        comment: columns.data.comment,
        createdAt: columns.data.created_at,
        updatedAt: columns.data.updated_at,
      })
    : columns;
  if (parsed.success) return parsed.data;
  const id = typeof row === 'object' && row !== null && 'attendance_id' in row ? row.attendance_id : undefined;
  const problems = parsed.error.issues.map((issue) => issue.path.join('.'));
  console.warn('event_feedback.row_skipped', { id, problems });
  return null;
}
