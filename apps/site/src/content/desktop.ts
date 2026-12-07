/**
 * The words on the home page's desktop hero: each window's file name and what it says. Marketing changes these, so
 * they live here rather than in the markup. The chat's messages are the about window's (`content/home.ts`), and the
 * next event, the sticky note, the poster and the board come from Supabase.
 */

/** One command in the terminal and what it printed: a line, or a row of names like `ls` prints. */
export type TerminalEntry = Readonly<{ command: string; output: string | readonly string[] }>;

export const DESKTOP = {
  call: {
    fileName: '#about-lcs · call',
    /** What screen readers hear for the crew-cam picture. */
    camDescription:
      'The LCS crew-cam: Doug the duck, Coco the parrot and Krill the penguin at a laptop in the clubhouse',
    camLabel: 'crew-cam',
    nameplate: 'Doug, Coco and Krill',
    live: 'LIVE',
    controls: ['MIC', 'CAM'],
    leave: 'LEAVE',
    inCall: '3 in the call',
    /** The message box at the foot of the chat; it opens the club's Discord, where the real chat is. */
    message: 'Message #about-lcs',
    /** Read out after the box's words, so screen readers know where it goes. */
    messageWhere: 'on the LCS Discord',
  },
  nextUp: {
    fileName: 'next-up.ics',
    caption: 'Next up',
    addToCalendar: 'Add to calendar',
    nothing: 'Nothing on the calendar yet.',
    allEvents: { label: 'See past events', href: '/#events' },
  },
  terminal: {
    fileName: 'terminal',
    entries: [
      { command: 'whoami', output: 'lcs, the computer science club at Laurier' },
      { command: 'ls events/', output: ['reviews', 'meet-the-pros', 'workshops', 'socials'] },
    ],
    /** Typed at the prompt, waiting with the cursor after it. */
    lastCommand: 'open next-up.ics',
  },
  paint: {
    fileName: 'doodle.png · LCS Paint',
    empty: 'Nothing on the board yet.',
  },
} as const satisfies {
  call: Readonly<Record<string, string | readonly string[]>>;
  nextUp: Readonly<{
    fileName: string;
    caption: string;
    addToCalendar: string;
    nothing: string;
    allEvents: Readonly<{ label: string; href: string }>;
  }>;
  terminal: Readonly<{ fileName: string; entries: readonly TerminalEntry[]; lastCommand: string }>;
  paint: Readonly<{ fileName: string; empty: string }>;
};
