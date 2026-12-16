/** Copy for each state of the public event feedback page. */
import type { EventCategory } from '../lib/posters';

export const EVENT_PHRASES: Record<EventCategory, string> = {
  review: 'the review session',
  social: 'the social',
  career: 'the career event',
  workshop: 'the workshop',
  hackathon: 'the hackathon',
  meet_the_pros: 'Meet the Pros',
};

export const FEEDBACK = {
  label: 'Feedback',
  loading: 'Loading feedback…',
  openTitle: 'How was it?',
  introduction: (event: string) =>
    `Tell LCS how ${event} went. Stars are enough; a comment helps plan the next one.`,
  rating: 'Your rating',
  ratingText: (rating: number) => `${rating} out of 5`,
  ratingAccessible: (rating: number) => `${rating} out of 5 stars`,
  noRating: 'No rating selected',
  comment: 'Anything else? (optional)',
  privacy: 'LCS will see your name and Laurier email with this.',
  send: 'Send feedback',
  sending: 'Sending…',
  required: 'Choose a rating before sending.',
  seeEvents: 'See all events',
  retry: 'Try again',
  absent: {
    kicker: 'Check in first.',
    title: 'Nothing to review here',
    text: 'Feedback is for people who checked in at an event. Open this on the phone you checked in with.',
  },
  waiting: {
    title: 'Almost time.',
    opens: (time: string) => `Feedback opens at ${time}`,
    text: "That's 30 minutes after you checked in. Keep this page open and it'll switch over on its own.",
  },
  sent: {
    kicker: 'Feedback sent',
    title: (name: string) => name ? `Thanks, ${name}.` : 'Thanks.',
    editUntil: (day: string) => `You can change your answer until ${day}.`,
    answer: 'Your answer',
    time: (time: string) => `Sent at ${time}`,
    edit: 'Change my answer',
  },
  notice: {
    link: 'Leave feedback',
    menuButton: (event: string) => `Menu. Feedback waiting for ${event}`,
    waiting: (event: string) => `Feedback waiting for ${event}`,
    eventName: (event: string) => event,
  },
  closed: {
    kicker: 'Feedback closed',
    title: 'All wrapped up.',
    text: (day: string | null) => day
      ? `Feedback for this event closed on ${day}. Thanks for coming out.`
      : 'Feedback for this event has closed. Thanks for coming out.',
  },
  errors: {
    not_open_yet: 'Feedback isn’t open yet. Try again when it opens.',
    closed: 'Feedback for this event has closed.',
    slow_down: 'Too many attempts. Wait a little and try again.',
    invalid_input: 'Check your rating and keep your comment to 1,000 characters.',
    failed: 'We couldn’t reach feedback. Try again in a moment.',
  },
} as const;
