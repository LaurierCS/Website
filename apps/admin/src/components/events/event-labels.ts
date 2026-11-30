/**
 * What the admin calls each kind of event, highlight and document. A new one in `types/` is one more entry here;
 * TypeScript points at the record until it has it.
 */
import type { DocumentKind } from '../../types/event-document';
import type { EventCategory, EventHighlight } from '../../types/event';

export const CATEGORY_NAMES: Readonly<Record<EventCategory, string>> = {
  review: 'Review session',
  social: 'Social',
  career: 'Career',
  workshop: 'Workshop',
  hackathon: 'Hackathon',
  meet_the_pros: 'Meet the Pros',
};

export const HIGHLIGHT_NAMES: Readonly<Record<EventHighlight, string>> = {
  food: 'Food',
  snacks: 'Snacks',
  drinks: 'Drinks',
  speaker_series: 'Speaker series',
};

export const DOCUMENT_KIND_NAMES: Readonly<Record<DocumentKind, string>> = {
  practice_exam: 'Practice exam',
  slides: 'Slides',
  recording: 'Recording',
  navigator: 'Navigator',
  form: 'Form',
  website: 'Website',
  other: 'Other',
};
