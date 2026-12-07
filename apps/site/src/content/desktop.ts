/**
 * The words on the home page's desktop hero: each window's file name and what it says, the folders and files on
 * the desktop and where they go, and about.txt. Marketing changes these, so they live here rather than in the
 * markup. The chat's messages are the about window's (`content/home.ts`), and the next event, the sticky note's
 * lines, the poster and the board come from Supabase.
 */
import { socialLink } from '../lib/site';
import { RESOURCES } from './resources';

/** One command in the terminal and what it printed: a line, or a row of names like `ls` prints. */
export type TerminalEntry = Readonly<{ command: string; output: string | readonly string[] }>;

/**
 * A folder or a file on the desktop that opens a page elsewhere. `where` is read out after its name, so screen
 * readers know where it goes. A file shows its kind (`badge`) on the page.
 */
export type DesktopIcon = Readonly<
  { label: string; where: string; href: string } & (
    | { shape: 'folder'; color: 'blue' | 'orange' | 'sky' }
    | { shape: 'file'; badge: string; color: 'pink' | 'yellow' }
  )
>;

/** A part of about.txt: its heading, in its own accent, then its lines; a placeholder line is dimmer. */
export type AboutPart = Readonly<{
  heading: string;
  accent: 'yellow' | 'pink' | 'sky';
  lines: readonly Readonly<{ text: string; dim?: boolean }>[];
}>;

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
  /** The folders and files on the desktop, in order. about.txt comes after them and opens in Notepad. */
  icons: [
    {
      label: 'recordings',
      where: 'review and talk recordings on YouTube',
      href: RESOURCES.kinds.recording.href,
      shape: 'folder',
      color: 'blue',
    },
    {
      label: 'slides',
      where: 'slides on the LCS GitHub',
      href: socialLink('github').href,
      shape: 'folder',
      color: 'orange',
    },
    { label: 'github', where: 'the LCS GitHub', href: socialLink('github').href, shape: 'folder', color: 'sky' },
    {
      label: 'practice exams',
      where: 'practice questions and solutions on GitHub',
      href: RESOURCES.kinds.practice.href,
      shape: 'file',
      badge: 'PDF',
      color: 'pink',
    },
  ],
  /** The sticky note's heading; its lines are the ones execs write in the admin. */
  stickyHeading: 'to do',
  about: {
    label: 'about.txt',
    badge: 'TXT',
    fileName: 'about.txt · Notepad',
    close: 'Close about.txt',
    menu: ['File', 'Edit', 'Format', 'View', 'Help'],
    title: 'about.txt',
    intro: "Laurier Computing Society is Wilfrid Laurier's computer science club, run by students.",
    parts: [
      {
        heading: 'History',
        accent: 'yellow',
        lines: [
          {
            text:
              'When LCS started, who started it, and how it grew to the club it is now. ' +
              'Marketing writes this part.',
            dim: true,
          },
        ],
      },
      {
        heading: 'Mission',
        accent: 'pink',
        lines: [
          {
            text:
              'What LCS is for: midterm reviews, workshops, Meet the Professionals and socials, so CS at Laurier ' +
              'is easier to get into. Marketing writes this too',
            dim: true,
          },
        ],
      },
      {
        heading: 'Team',
        accent: 'sky',
        lines: [
          { text: 'Presidents: Michelle Chala, Naomi Aiyevbekpen' },
          {
            text:
              '7 teams: Academics, Admin, Engineering, Events, Finance, Marketing and Outreach. ' +
              'talk about fossa maybe idk',
            dim: true,
          },
        ],
      },
    ],
    /** The last line: a command at the prompt that takes you to the team, and the key that runs it. */
    teamLink: { command: 'open team/', hint: 'press Enter', href: '/#team' },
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
  icons: readonly DesktopIcon[];
  stickyHeading: string;
  about: Readonly<{
    label: string;
    badge: string;
    fileName: string;
    close: string;
    menu: readonly string[];
    title: string;
    intro: string;
    parts: readonly AboutPart[];
    teamLink: Readonly<{ command: string; hint: string; href: string }>;
  }>;
};
