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

/**
 * The heading over an event's list of points (what it has in store), by kind of event: what a talk covers, what a
 * review goes over, what's planned at a social.
 */
export const POINTS_HEADINGS: Readonly<Record<EventCategory, string>> = {
  review: "What we'll go over",
  social: "What's planned",
  career: "What they'll cover",
  workshop: "What you'll learn",
  hackathon: "What's happening",
  meet_the_pros: "What they'll cover",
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

export const PLATFORM_JOIN_LABELS: Readonly<Record<MeetingPlatform, string>> = {
  zoom: 'Join on Zoom',
  meet: 'Join on Google Meet',
  other: 'Join online',
};

/** The line under "Zoom, from any device", once the link is up. Any other link has nothing to add. */
export const PLATFORM_HINTS: Readonly<Record<MeetingPlatform, string | null>> = {
  zoom: "Zoom runs in your browser, so you don't need the app.",
  meet: "Meet runs in your browser, so you don't need the app.",
  other: null,
};

export const EVENT_PAGE = {
  back: "Back to what's on",
  addToCalendar: 'Add to calendar',
  share: 'Share',
  linkCopied: 'Link copied',
  atAGlance: 'At a glance',
  when: 'When',
  time: 'Time',
  where: 'Where',
  dressCode: 'Dress',
  speakerCount: 'Speakers',
  locationTba: 'Location TBA',
  timeTba: 'Time TBA',
  watchLive: 'Watch it live',
  watchLiveNote: "Can't make it? It's streamed on YouTube.",
  streamed: 'Streamed',
  joinOnline: 'Joining online',
  joinLinkSoon: 'The link goes up here before it starts.',
  joinFrom: (platform: string) => `${platform}, from any device`,
  scanIn: {
    title: 'Scan in',
    body: 'We put a QR code up on the screen during the intro. Scanning it shows FOSSA how many students came out, which helps us keep running nights like this.',
  },
  gettingThere: 'Getting there',
  room: (room: string) => `Room ${room}`,
  openInMaps: 'Open in Google Maps',
  partners: 'In collaboration with',
  speakers: 'Speakers',
  speakersFrom: 'Speakers from',
  speakerTotal: (count: number) => (count === 1 ? '1 speaker' : `${count} speakers`),
  linkedIn: (name: string) => `${name} on LinkedIn`,
  resources: 'Resources',
  lastTime: 'How the last one went',
  photosFromTheNight: 'Photos from the night',
  seeAllPhotos: (count: number) => (count === 1 ? 'See the photo' : `See all ${count} photos`),
  photosPage: {
    title: (event: string) => `Photos from ${event}`,
    back: (event: string) => `Back to ${event}`,
    empty: 'No photos from this one yet. They go up here once the club has picked them.',
  },
  lastTimeLink: (title: string, date: string) => `${title}, ${date}`,
  past: 'This one has happened',
  today: 'Starts today',
  inDays: (days: number) => (days === 1 ? 'Starts tomorrow' : `Starts in ${days} days`),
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
