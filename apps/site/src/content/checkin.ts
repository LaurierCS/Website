/**
 * The words on the check-in page (lauriercs.org/checkin), a guest list on a clipboard. Marketing changes these, so
 * they live here rather than in the markup; which event is open comes from the `checkin` Edge Function.
 */
import type { LaurierDomain } from '../lib/checkin';

const people = (count: number) => (count === 1 ? '1 person' : `${count} people`);

export const CHECKIN = {
  pageTitle: 'Check in · LCS',
  description: 'Get on the guest list at a Laurier Computing Society event, with the code on the screen.',

  open: {
    kicker: 'Tonight',
    title: 'Get on the list.',
    intro: "Add your name to tonight's guest list. FOSSA uses it to count who came out.",
    onList: (count: number) => `${people(count)} on the list`,
    /** The phone's shorter line above the title. */
    kickerWithCount: (count: number) => `Tonight · ${count} on the list`,
  },
  done: {
    saved: "You're on the list",
    already: "You're already on the list",
    title: (firstName: string) => `See you inside, ${firstName}.`,
    checkedInAt: (time: string) => `Checked in at ${time}`,
  },
  closed: {
    kicker: 'Check-in',
    title: "Check-in isn't open right now",
    body: "It opens a little before each event starts. Come back when you're there.",
    nextLabel: 'Next up',
    opensToday: 'Check-in opens today at',
    opensLater: 'Check-in opens',
    nothingNext: 'Nothing on the list yet.',
    viewEvent: 'View event',
    seeEvents: 'See all events',
  },
  failed: {
    title: "We couldn't load check-in",
    body: 'Check-in is having trouble loading. Wait a moment, then try again.',
    tryAgain: 'Try again',
  },

  sheet: {
    caption: 'Guest list',
    yourLine: "That's you",
    earlier: 'Earlier names, blurred out',
  },
  fields: {
    firstName: 'First name',
    lastName: 'Last name',
    username: 'Laurier username',
    domain: 'Email domain',
    code: 'Code on the screen',
  },
  problems: {
    firstName: 'Enter your first name.',
    lastName: 'Enter your last name.',
    code: 'Enter the 4-letter code on the screen.',
  },
  usernameHints: {
    'mylaurier.ca': 'Laurier usernames are 4 letters and 4 numbers, like smit1234.',
    'wlu.ca': 'Use your wlu.ca username: letters, numbers and dots, like jsmith.',
  } satisfies Readonly<Record<LaurierDomain, string>>,
  privacy: 'Your name and Laurier email go to LCS and FOSSA to count attendance.',

  submit: 'Add me to the list',
  submitting: 'Adding you…',
  tryAgain: 'Try again',
  notYou: (firstName: string) => `Not ${firstName}?`,
  forget: 'Clear my details',
  confirmForget: 'Tap again to clear',
  forgetWarning: "This phone won't be able to leave feedback.",
  feedbackReminder: "Keep this page open. In 30 minutes it'll ask how the event's going.",

  results: {
    wrongCode: "That code isn't right. Check the screen and type it in.",
    closed: "Check-in has closed. If you're at the event, ask someone from LCS to add you.",
    slowDown: 'Too many tries from here. Wait a few minutes, then try again.',
    failed: "We couldn't reach check-in. Check your connection, then try again.",
    redirecting: 'This event uses a form. Taking you there…',
  },
} as const;
