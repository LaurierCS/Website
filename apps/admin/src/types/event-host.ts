/** Hosts on an event: a team member or a guest, plus the display details the event editor needs. */
import { z } from 'zod';

export const HostCardSchema = z.object({
  id: z.uuid(), eventId: z.uuid(), sortOrder: z.number().int().nonnegative(), kind: z.enum(['team', 'guest']),
  personId: z.uuid(), name: z.string().trim().min(1), subtitle: z.string().nullable(), pictureUrl: z.url().nullable(),
  company: z.object({ name: z.string(), colour: z.string(), logoUrl: z.url().nullable() }).nullable(), isPublic: z.boolean(),
});
/** A host ready to show in the event editor. */
export type HostCard = Readonly<z.infer<typeof HostCardSchema>>;
/** What the event editor saves, in its intended order. */
export type HostFields = Readonly<{ kind: 'team'; teamId: string } | { kind: 'guest'; guestId: string }>;
/** A guest speaking at an event, without their display details. */
export type SpeakerLink = Readonly<{ eventId: string; guestId: string }>;
