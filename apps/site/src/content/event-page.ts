/**
 * The words on an event's own page. Marketing changes these, so they live here rather than in the markup; the
 * event itself comes from the events table, set in the admin.
 */
import type { DocumentKind, EventHighlight, MeetingPlatform } from '../lib/event-page';
import type { EventCategory } from '../lib/posters';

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
  other: 'Link',
};

export const PLATFORM_NAMES: Readonly<Record<MeetingPlatform, string>> = { zoom: 'Zoom', meet: 'Google Meet', other: 'Online' };

export const EVENT_PAGE = {
  atAGlance: 'At a glance',
  when: 'When',
  where: 'Where',
  dressCode: 'Dress code',
  locationTba: 'Location TBA',
  timeTba: 'Time TBA',
  watchLive: 'Watch it live',
  joinOnline: 'Joining online',
  joinLinkSoon: 'The link goes up here before it starts.',
  scanIn: {
    title: 'Scan in',
    body: 'We put a QR code up on the screen during the intro. Scanning it shows FOSSA how many students came out, which helps us keep running nights like this.',
  },
  topics: "What they'll cover",
  partners: 'In collaboration with',
  speakers: 'Speakers',
  speakersFrom: 'Speakers from',
  resources: 'Resources',
  lastTime: 'Last time',
  past: 'This one has happened.',
  today: 'Today!',
  inDays: (days: number) => (days === 1 ? 'Tomorrow' : `In ${days} days`),
  backHome: 'Back to all events',
  notFound: {
    title: 'No event lives here.',
    body: "The link may be old, or the event's link name changed. Every event coming up is on the home page.",
  },
  failed: {
    title: "This event couldn't be loaded.",
    body: 'Give it a minute and reload the page. If it keeps happening, the events are on our Instagram too.',
  },
} as const;
