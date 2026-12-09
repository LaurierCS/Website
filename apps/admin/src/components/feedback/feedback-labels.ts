/** The copy shown on the Feedback tab, its response rows and its slide card. */
export const FEEDBACK_LABELS = {
  tab: 'Feedback',
  live: 'live',
  average: 'AVERAGE RATING',
  responses: 'RESPONSES',
  progress: 'Share of checked-in people who left feedback',
  noRatings: 'No ratings yet',
  responseOf: (count: number) => `from ${count} responses`,
  checkedIn: (count: number) => `of ${count} checked in`,
  leftFeedback: (responses: number, attendees: number) => `${responses} of ${attendees} checked in left feedback`,
  responsesTitle: 'Feedback responses',
  noFeedback: 'No feedback yet',
  emptyBody: 'Each person can leave some 30 minutes after they check in. New responses show up here live.',
  loading: 'Loading feedback',
  tryAgain: 'Try again',
  errorBody: 'Try again to reload feedback.',
  noComment: 'No comment',
  close: 'Close',
  edited: '· edited',
  justNow: '· just now',
  showAll: (count: number) => `Show all ${count}`,
  showLatest: 'Show the latest',
  cardTitle: 'Card for feedback',
  cardDescription:
    'Put it on the last slide. Phones scan it and go to lauriercs.org/feedback; it only works on the phone ' +
    'that checked in.',
  cardLabel: 'HOW WAS IT?',
  cardAddress: 'lauriercs.org/feedback',
  cardBottomLine: 'Scan with the phone you checked in with.',
  cardFileName: 'feedback',
  cardCopyButton: 'Copy feedback card image',
  cardDownloadButton: 'Download feedback card PNG',
} as const;

export const FEEDBACK_COLUMN_LABELS = {
  rating: 'Rating',
  comment: 'Comment',
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  createdAt: 'Sent',
} as const;
