/**
 * An event's speakers and hosts as the admin works with them, from the v2 `event_hosts` table with each person
 * joined in. A host is a guest or a team member, never both.
 */
import { z } from 'zod';

export const HOST_KINDS = ['guest', 'team'] as const;
export type HostKind = (typeof HOST_KINDS)[number];

/** Who a host is: a guest or a team member, by their own id. The event's list is saved as these, in order. */
export type HostRef = Readonly<{ kind: HostKind; personId: string }>;

/** One host's place on an event, as an import saves it: who they are and where they come in the running order. */
export const EventHostLinkSchema = z.object({
  eventId: z.uuid(),
  kind: z.enum(HOST_KINDS),
  personId: z.uuid(),
  sortOrder: z.number().int().nonnegative(),
});
export type EventHostLink = Readonly<z.infer<typeof EventHostLinkSchema>>;

/** One of an event's hosts, ready to show: who they are and what the list says about them. */
export const EventHostSchema = z.object({
  kind: z.enum(HOST_KINDS),
  personId: z.uuid(),
  name: z.string().trim().min(1),
  /** The line under their name: a guest's title and company, or a team member's role. */
  subtitle: z.string().nullable(),
  pictureUrl: z.url().nullable(),
  /** A guest's company colour, for the ring round their face; null for a team member or a guest with no company. */
  colour: z.string().nullable(),
});
export type EventHost = Readonly<z.infer<typeof EventHostSchema>>;

/** A guest speaking at an event: one guest host row, without its place in the running order. */
export type SpeakerLink = Readonly<{ eventId: string; guestId: string }>;
