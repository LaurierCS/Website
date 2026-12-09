/** A checked feedback response joined to the name and email shown on the event door list. */
import { z } from 'zod';

export const FeedbackSchema = z.object({
  attendanceId: z.uuid(),
  eventId: z.uuid(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  rating: z.number().min(0.5).max(5),
  comment: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

export type Feedback = z.infer<typeof FeedbackSchema>;
