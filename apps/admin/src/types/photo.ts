/**
 * A photo in the library, as the admin works with it, matching the v2 `photos` table. A photo can be from an
 * event, in the team credits, show guests, or none of those yet. It's kept whole at its own shape; spots with a
 * fixed shape crop it around its focus point.
 */
import { z } from 'zod';

export const PhotoSchema = z.object({
  id: z.uuid(),
  /** Path in the `event-photos` bucket. */
  path: z.string().min(1),
  url: z.url(),
  /** What the photo shows: its name in the admin and its alt text on the site. Null until someone writes it. */
  description: z.string().nullable(),
  eventId: z.uuid().nullable(),
  isTeamPhoto: z.boolean(),
  /** Chosen for its event's page on the site. Off until an exec picks it, so not every upload is shown there. */
  onEventPage: z.boolean(),
  /** The saved file's size in pixels, so a page can lay the photo out at its shape before it loads. */
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** The part that matters, from 0 to 1 across and down from the top-left corner. */
  focus: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
  /** The guests tagged in it, each with the photo's place among that guest's photos. */
  guestOrder: z.record(z.uuid(), z.number().int().nonnegative()).readonly(),
  /** Its place in its event's gallery. 0, like the other orders, until someone puts it in order. */
  galleryOrder: z.number().int().nonnegative(),
  /** Its place among the team photos beside the credits. */
  teamOrder: z.number().int().nonnegative(),
  /** When it was uploaded; photos not put in order yet are shown oldest first. */
  createdAt: z.iso.datetime({ offset: true }),
});
export type Photo = Readonly<z.infer<typeof PhotoSchema>>;
export type Focus = Photo['focus'];

/** A guest tagged in a photo, with the photo's place among that guest's photos, as an import saves it. */
export const PhotoGuestTagSchema = z.object({
  photoId: z.uuid(),
  guestId: z.uuid(),
  sortOrder: z.number().int().nonnegative(),
});
export type PhotoGuestTag = Readonly<z.infer<typeof PhotoGuestTagSchema>>;

/** The ids of the guests tagged in a photo. */
export function guestIdsOf(photo: Pick<Photo, 'guestOrder'>): readonly string[] {
  return Object.keys(photo.guestOrder);
}

/** One of the orders photos can be put in by dragging them: an event's gallery, the team credits, or a guest's. */
export type PhotoOrder =
  | Readonly<{ kind: 'event'; eventId: string }>
  | Readonly<{ kind: 'team' }>
  | Readonly<{ kind: 'guest'; guestId: string }>;

/** A photo's place in `order`. */
export function placeIn(order: PhotoOrder, photo: Photo): number {
  switch (order.kind) {
    case 'event':
      return photo.galleryOrder;
    case 'team':
      return photo.teamOrder;
    case 'guest':
      return photo.guestOrder[order.guestId] ?? 0;
  }
}

/**
 * The photos as `order` shows them: the ones put in order first (1, 2, 3...), then the ones not put in order yet,
 * oldest first, so a new upload joins the end.
 */
export function inOrder(photos: readonly Photo[], order: PhotoOrder): readonly Photo[] {
  return [...photos].sort((a, b) => {
    const [first, second] = [placeIn(order, a), placeIn(order, b)];
    if (first === second) return a.createdAt.localeCompare(b.createdAt);
    if (first === 0) return 1;
    if (second === 0) return -1;
    return first - second;
  });
}

/** What the bulk bar sets on every selected photo. Fields left out stay as they are on each photo. */
export type PhotoChanges = Readonly<Partial<Pick<Photo, 'description' | 'eventId' | 'isTeamPhoto' | 'onEventPage'>>>;

/** Everything an exec can change on one photo, saved together. */
export type PhotoEdits = Readonly<
  Pick<Photo, 'description' | 'eventId' | 'isTeamPhoto' | 'onEventPage' | 'focus'> & { guestIds: readonly string[] }
>;

/** How the admin names a photo to people and screen readers: its description, until it has one. */
export function photoName(photo: Pick<Photo, 'description'>): string {
  return photo.description ?? 'a photo with no description';
}

/** Where a click at (`x`, `y`) pixels lands on a photo shown `width` by `height`, as a focus point. */
export function focusAt(x: number, y: number, width: number, height: number): Focus {
  return { x: clampToUnit(x / width), y: clampToUnit(y / height) };
}

/** The focus point moved by (`dx`, `dy`), as fractions of the photo, staying on the photo. */
export function moveFocus(focus: Focus, dx: number, dy: number): Focus {
  return { x: clampToUnit(focus.x + dx), y: clampToUnit(focus.y + dy) };
}

function clampToUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** What an upload sets on every photo in the batch. Each photo can be changed on its own afterwards. */
export type BatchDefaults = Readonly<{ eventId: string | null; isTeamPhoto: boolean; onEventPage: boolean; guestId: string | null }>;

export const NO_DEFAULTS: BatchDefaults = { eventId: null, isTeamPhoto: false, onEventPage: false, guestId: null };

export type PhotoGroup = Readonly<{ eventId: string | null; photos: readonly Photo[] }>;

/**
 * Photos by event: one group per event in the order of `eventIds` (the events list, newest first), then the photos
 * with no event yet. Events without photos are left out. Each event's photos are in its gallery order; the ones with
 * no event yet are oldest first.
 */
export function groupByEvent(photos: readonly Photo[], eventIds: readonly string[]): readonly PhotoGroup[] {
  const byEvent = new Map<string | null, Photo[]>();
  for (const photo of photos) {
    const group = byEvent.get(photo.eventId);
    if (group) group.push(photo);
    else byEvent.set(photo.eventId, [photo]);
  }
  // An event missing from the list (it failed to read) still gets a group, after the ones that are listed.
  const place = (eventId: string | null) => {
    if (eventId === null) return Infinity;
    const index = eventIds.indexOf(eventId);
    return index === -1 ? eventIds.length : index;
  };
  return [...byEvent.entries()]
    .sort(([a], [b]) => place(a) - place(b))
    .map(([eventId, group]) => ({
      eventId,
      photos: eventId === null ? oldestFirst(group) : inOrder(group, { kind: 'event', eventId }),
    }));
}

function oldestFirst(photos: readonly Photo[]): readonly Photo[] {
  return [...photos].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
