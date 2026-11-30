/** The person and company details needed to draw a saved event host. */
import { z } from 'zod';

const HostCompanySchema = z.object({
  name: z.string().trim().min(1),
  colour: z.string(),
  logoUrl: z.url().nullable(),
});

export const HostCardSchema = z.object({
  id: z.uuid(),
  eventId: z.uuid(),
  sortOrder: z.number().int().nonnegative(),
  kind: z.enum(['team', 'guest']),
  personId: z.uuid(),
  name: z.string().trim().min(1),
  subtitle: z.string().nullable(),
  pictureUrl: z.url().nullable(),
  company: HostCompanySchema.nullable(),
  isPublic: z.boolean(),
});

/** A host ready to show in the event editor. */
export type HostCard = Readonly<z.infer<typeof HostCardSchema>>;

/** One person in the order the editor wants to save. */
export type HostFields = Readonly<{ kind: 'team'; teamId: string } | { kind: 'guest'; guestId: string }>;

/** A guest speaking at an event, without their display details. */
export type SpeakerLink = Readonly<{ eventId: string; guestId: string }>;
