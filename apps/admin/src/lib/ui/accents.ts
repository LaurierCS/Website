/**
 * Which of the five LCS accents something gets. The rotating accent is part of the brand, so it is picked here
 * and nowhere else: by position for things in a row (department headings), from a name for a person, so
 * they keep the same colour on every visit, and from its kind for an event.
 */
import type { EventCategory } from '../../types/event';

export const ACCENTS = ['pink', 'yellow', 'blue', 'sky', 'orange'] as const;
export type Accent = (typeof ACCENTS)[number];

/**
 * Each kind of event's accent, so a kind looks the same on every ticket. Six kinds share five accents: the two
 * career kinds (career nights and Meet the Pros) share yellow.
 */
export const CATEGORY_ACCENTS: Readonly<Record<EventCategory, Accent>> = {
  review: 'blue',
  social: 'pink',
  career: 'yellow',
  meet_the_pros: 'yellow',
  workshop: 'sky',
  hackathon: 'orange',
};

/** The accent for the item at `index` in a row, going round the five in order. */
export function accentAt(index: number): Accent {
  return ACCENTS[index % ACCENTS.length] ?? 'pink';
}

/** The accent for a name. The same name always gets the same accent. */
export function accentFor(name: string): Accent {
  let total = 0;
  for (const character of name) total += character.codePointAt(0) ?? 0;
  return accentAt(total);
}
