/**
 * How the event page draws each kind of thing: the Lucide icon beside a highlight, a resource, a fact or a
 * platform, and each platform's colour. A new highlight, resource kind or platform is one more entry here;
 * TypeScript points at the record until it has it.
 */
import meetLogo from '../../assets/logos/google-meet.svg';
import zoomLogo from '../../assets/logos/zoom.svg';
import type { DocumentKind, EventHighlight, MeetingPlatform } from '../../lib/event-page';

export const HIGHLIGHT_ICONS: Readonly<Record<EventHighlight, string>> = {
  food: 'pizza',
  snacks: 'cookie',
  drinks: 'cup-soda',
  speaker_series: 'mic',
};

export const DOCUMENT_ICONS: Readonly<Record<DocumentKind, string>> = {
  practice_exam: 'file-text',
  slides: 'presentation',
  recording: 'circle-play',
  navigator: 'compass',
  form: 'clipboard-list',
  website: 'globe',
  other: 'link',
};

/** Each platform's Join button: its own colour, so students recognise it at a glance. */
export const PLATFORM_BUTTONS: Readonly<Record<MeetingPlatform, string>> = {
  zoom: 'bg-zoom text-white',
  meet: 'bg-meet text-white',
  other: 'bg-blue text-ink',
};

/** Each platform's own logo, on a white tile beside "Joining online". Any other link gets the video icon instead. */
export const PLATFORM_LOGOS: Readonly<Record<MeetingPlatform, typeof zoomLogo | null>> = {
  zoom: zoomLogo,
  meet: meetLogo,
  other: null,
};

/** The icons the page uses for its own labels. */
export const FACT_ICONS = {
  when: 'calendar',
  time: 'clock',
  where: 'map-pin',
  online: 'video',
  dress: 'shirt',
  speakers: 'users',
  stream: 'radio',
  scanIn: 'scan-line',
  calendar: 'calendar-plus',
  share: 'share-2',
  back: 'arrow-left',
  external: 'arrow-up-right',
  photo: 'image',
} as const;
