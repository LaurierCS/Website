/**
 * Names for the browser's page transitions. A ticket's picture and its event's poster share one, so opening an
 * event from its ticket grows the picture into the poster. A name must be unique on a page, so only the booth's
 * tickets carry it, never the copies in "All events".
 */

/** The transition name shared by an event's ticket picture and its poster. */
export function posterTransition(slug: string): string {
  return `poster-${slug}`;
}
