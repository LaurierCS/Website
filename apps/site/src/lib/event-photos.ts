/**
 * An event's photos on the site: the ones an exec chose for its page (`on_event_page`), in their saved order. The
 * event's page shows the first few; its photos page (`/events/<slug>/photos`) shows them all. Rows are checked
 * here, once.
 */
import { z } from 'zod';
import type { IsoDate } from './dates';

/** The photo columns both pages read, inside an event's select. */
export const PHOTO_COLUMNS = 'photos(path, alt, width, height, sort_order, on_event_page)';

export const PhotoRowSchema = z.object({
  path: z.string().min(1),
  alt: z
    .string()
    .trim()
    .nullable()
    .transform((value) => value || null),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sort_order: z.number(),
  on_event_page: z.boolean(),
});
export type PhotoRow = z.infer<typeof PhotoRowSchema>;

/** A photo as the site shows it: its address, its description, and its shape so it can be laid out before it loads. */
export type EventPhoto = Readonly<{ url: string; alt: string; width: number; height: number }>;

/** The photos chosen for the event's page, in their order. `title` describes a photo that has no description. */
export function chosenPhotos(rows: readonly PhotoRow[], title: string, photoUrl: (path: string) => string): readonly EventPhoto[] {
  return rows
    .filter((row) => row.on_event_page)
    .toSorted((a, b) => a.sort_order - b.sort_order)
    .map((row) => ({ url: photoUrl(row.path), alt: row.alt ?? `A photo from ${title}`, width: row.width, height: row.height }));
}

/** Everything the photos page shows: the event it's from, and every chosen photo. */
export type EventGallery = Readonly<{ slug: string; title: string; date: IsoDate; photos: readonly EventPhoto[] }>;

/** What the photos page reads. */
export const GALLERY_COLUMNS = `slug, title, date, ${PHOTO_COLUMNS}`;

const GalleryRowSchema = z.object({
  slug: z.string().min(1),
  title: z.string().trim().min(1),
  date: z.iso.date(),
  photos: z.array(PhotoRowSchema),
});

/** An event row (`GALLERY_COLUMNS`) as its photos page, or null when it can't be read. */
export function toEventGallery(row: unknown, photoUrl: (path: string) => string): EventGallery | null {
  const parsed = GalleryRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { slug, title, date, photos } = parsed.data;
  return { slug, title, date, photos: chosenPhotos(photos, title, photoUrl) };
}
