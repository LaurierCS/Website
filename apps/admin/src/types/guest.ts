/**
 * An LCS guest as the admin works with them, matching the v2 `guests` table.
 */
import { z } from 'zod';
import type { CompanyBadge } from './company';

export const GuestSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1, 'Give the guest a name.'),
  title: z.string().nullable(),
  /** The company they work at, or null when none is set. */
  companyId: z.uuid().nullable(),
  /** Path in the `guest-photos` bucket, when there is a headshot. */
  picturePath: z.string().nullable(),
  pictureUrl: z.url().nullable(),
  linkUrl: z.url().nullable(),
});
export type Guest = Readonly<z.infer<typeof GuestSchema>>;

/** What an exec fills in for a guest. */
export type GuestFields = Readonly<Pick<Guest, 'name' | 'title' | 'companyId' | 'linkUrl'>>;

/** What a card shows about a guest. */
export type GuestCard = Readonly<Pick<Guest, 'name' | 'title' | 'pictureUrl' | 'linkUrl'>>;

/**
 * One line of the guest book: the guest, their company, how many events and photos they're in, and the day of the
 * latest event they spoke at (`YYYY-MM-DD`), or null while they're on none yet.
 */
export type GuestBookLine = Readonly<{
  guest: Guest;
  company: CompanyBadge | null;
  events: number;
  photos: number;
  lastSpoke: string | null;
}>;

/** Where a guest shows up, so deleting them says what they come off. */
export type GuestUses = Readonly<{
  events: readonly Readonly<{ id: string; title: string; date: string }>[];
  photos: number;
}>;
