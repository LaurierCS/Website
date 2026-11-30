/**
 * The words on the page for an address that doesn't exist: the lost and found box, and what it says beside it.
 */
export const NOT_FOUND = {
  pageTitle: 'Page not found · LCS',
  description: "There's no page at this address on the Laurier Computing Society site.",
  kicker: '404 · Page not found',
  title: 'We checked the lost and found.',
  body: "There's no page at this address. It might have moved, or the link has a typo. Most people are looking for one of these:",
  linksLabel: 'Places on the site',
  backHome: 'Back home',
  /** What's written on the box: its tape label, and a note scribbled under it. */
  tape: 'Lost & found',
  scrawl: 'page 404?? → not in here',
  /** The things sticking out of the box: a poster with no course on it, and a ticket that lost its event. */
  lostPoster: { title: 'CP???', kind: 'Review' },
  lostTicket: { number: '404', title: 'Lost ticket' },
} as const;
