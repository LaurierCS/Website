/** The guest book's two parts: who still needs an event, and everyone else, by when they spoke. */
import type { GuestBookLine } from '../../types/guest';

/** A guest book line for someone on at least one event. */
type SpokenLine = GuestBookLine & { lastSpoke: string };

export type BookSections = Readonly<{
  /** Guests not on an event yet, in the order given (by name). Their photos can't be tagged until they are. */
  waiting: readonly GuestBookLine[];
  /** Everyone else, latest talk first; guests who last spoke on the same day stay in the order given. */
  spoken: readonly SpokenLine[];
}>;

export function bookSections(lines: readonly GuestBookLine[]): BookSections {
  const spoken = lines.filter((line): line is SpokenLine => line.lastSpoke !== null);
  return {
    waiting: lines.filter((line) => line.lastSpoke === null),
    // `YYYY-MM-DD` days compare as text.
    spoken: spoken.toSorted((a, b) => b.lastSpoke.localeCompare(a.lastSpoke)),
  };
}
