/** Checks feedback replies and decides which view and rating to show without touching the page. */
import { z } from 'zod';
import { EVENT_CATEGORIES } from './posters';

export const FEEDBACK_DELAY_MS = 30 * 60 * 1000;
export const COMMENT_LIMIT = 1000;
const rating = z.number().min(0.5).max(5).multipleOf(0.5);
const timestamp = z.iso.datetime({ offset: true });
const event = z.object({
  title: z.string().min(1),
  date: z.iso.date(),
  slug: z.string().nullable(),
  category: z.enum(EVENT_CATEGORIES),
  buildingCode: z.string().nullable(),
  room: z.string().nullable(),
});
const windowFields = {
  event,
  opensAt: timestamp,
  closesAt: timestamp,
  rating: z.null(),
  comment: z.null(),
  updatedAt: z.null(),
};
const statusSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('unknown') }),
  z.object({ ...windowFields, state: z.literal('waiting') }),
  z.object({ ...windowFields, state: z.literal('open') }),
  z.object({ ...windowFields, state: z.literal('sent'), rating, comment: z.string().nullable(), updatedAt: timestamp }),
  z.object({
    ...windowFields,
    state: z.literal('closed'),
    opensAt: timestamp.nullable(),
    closesAt: timestamp.nullable(),
    rating: rating.nullable(),
    comment: z.string().nullable(),
    updatedAt: timestamp.nullable(),
  }),
]);
export type FeedbackStatus = z.infer<typeof statusSchema>;

const resultSchema = z.union([
  z.object({ result: z.enum(['saved', 'not_open_yet', 'closed', 'unknown_key', 'slow_down', 'invalid_input']) }),
  z.object({ error: z.literal('invalid_input') }).transform(() => ({ result: 'invalid_input' as const })),
]);
export type FeedbackResult = z.infer<typeof resultSchema>['result'] | 'failed';

export function parseFeedbackStatus(body: unknown): FeedbackStatus | null {
  return statusSchema.safeParse(body).data ?? null;
}

export function parseFeedbackResult(body: unknown): FeedbackResult {
  return resultSchema.safeParse(body).data?.result ?? 'failed';
}

export function feedbackView(status: FeedbackStatus | 'absent' | 'failed', checkinOpen: boolean) {
  if (status === 'failed') return 'failed';
  if (status === 'absent' || status.state === 'closed' || status.state === 'unknown') {
    if (checkinOpen) return 'checkin';
    return status === 'absent' ? 'absent' : 'closed';
  }
  return status.state;
}

export function starRating(star: number, across: number): number {
  return across < 0.5 ? star - 0.5 : star;
}

export function stepRating(current: number, direction: -1 | 1): number {
  return Math.min(5, Math.max(0.5, current + direction * 0.5));
}
