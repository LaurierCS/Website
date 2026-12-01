/**
 * A company a guest works at, matching the v2 `companies` table. Its colour is the company's own brand colour,
 * shown beside its name in the guest book and on the site's speaker cards. It has two logos, each framed for where
 * it shows on the site: one for the speaker's face once they're picked, one for the back of their card.
 */
import { z } from 'zod';

/** A colour as `#rrggbb`, the only form the database accepts. */
export const COMPANY_COLOUR = z.string().regex(/^#[0-9a-f]{6}$/i, 'Pick a colour for the company.');

/** A whole `https://` address, the only kind the database accepts for a company's link. */
export const COMPANY_LINK = z.url({ protocol: /^https$/ });

export const CompanySchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1, 'Give the company a name.'),
  colour: COMPANY_COLOUR,
  /** Path in the `company-logos` bucket of the logo framed for a speaker's face, when there is one. */
  logoPath: z.string().nullable(),
  logoUrl: z.url().nullable(),
  /** The logo framed for the back of a speaker's card; without one, the card uses the face logo. */
  cardLogoPath: z.string().nullable(),
  cardLogoUrl: z.url().nullable(),
  /** Their own page (Instagram, Linktree, a website), opened from their chip when they partner on an event. */
  link: COMPANY_LINK.nullable(),
});
export type Company = Readonly<z.infer<typeof CompanySchema>>;

/** What the guest book shows of a guest's company: its name beside a dot in its colour. */
export const CompanyBadgeSchema = CompanySchema.pick({ id: true, name: true, colour: true });
export type CompanyBadge = Readonly<z.infer<typeof CompanyBadgeSchema>>;

/** What an exec fills in for a company; the logos are files, saved beside these. */
export type CompanyFields = Readonly<Pick<Company, 'name' | 'colour' | 'link'>>;

/** The places a company's logo shows on the site, each with its own framing. */
export const LOGO_PLACES = ['face', 'card'] as const;
export type LogoPlace = (typeof LOGO_PLACES)[number];

/** A change to each of a company's logos: keep it, put a new one in its place, or take it off. */
export type LogoChanges<Change> = Readonly<Record<LogoPlace, Change>>;
