/**
 * The words on the home page's desktop hero: each window's file name and what it says, the folders and files on
 * the desktop and where they go, about.txt, doodle.exe's Paint window and the poll. Marketing changes these,
 * so they live here rather than in the markup. The chat's messages are the about window's (`content/home.ts`), and
 * the next event, the sticky note's lines, the poster, the board and the poll come from Supabase.
 */
import type { DoodleColor, DoodleTool } from '../lib/doodles';
import { socialLink } from '../lib/site';
import { RESOURCES } from './resources';

/** One command in the terminal and what it printed: a line, or a row of names like `ls` prints. */
export type TerminalEntry = Readonly<{ command: string; output: string | readonly string[] }>;

/**
 * A folder on the desktop that opens a page elsewhere, with what's in it on its front (`mark`). `where` is read out
 * after its name, so screen readers know where it goes.
 */
export type DesktopIcon = Readonly<
  { label: string; where: string; href: string } & (
    | { shape: 'folder'; color: 'blue' | 'orange' | 'sky' }
    | { shape: 'file'; badge: string; color: 'pink' | 'yellow' }
  )
>;

/**
 * A window with a button in the dock: the home windows (the poll's spot holds the terminal while no poll is open),
 * then the windows that open from an icon.
 */
export type DockApp =
  | 'call'
  | 'poll'
  | 'terminal'
  | 'next'
  | 'arcade'
  | 'game'
  | 'doodle'
  | 'drafts'
  | 'photos'
  | 'slides'
  | 'about'
  | 'bin';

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
      'The LCS crew-cam: Doug the duck, Coco the parrot and Krill the penguin at a laptop in the clubhouse, ' +
      'with a game on the TV and an arcade machine in the corner',
    camLabel: 'crew-cam',
    nameplate: 'Doug, Coco and Krill',
    live: 'LIVE',
    controls: ['MIC', 'CAM'],
    leave: 'LEAVE',
    inCall: '3 in the call',
    /** The message box at the foot of the chat; it opens the club's Discord, where the real chat is. */
    message: 'Join the Discord to chat',
    /** Read out after the box's words, so screen readers know where it goes. */
    messageWhere: 'on the LCS Discord',
    /** At the end of the chat's first message, opening about.txt. */
    aboutLink: 'More in about.txt',
  },
  nextUp: {
    fileName: 'next-up.ics',
    caption: 'Next up',
    addToCalendar: 'Add to calendar',
    nothing: 'Nothing on the calendar yet.',
    /** Read out before the event's name, for its poster beside the week. */
    poster: 'Poster for',
    /** What screen readers hear for the week strip, and for the day that's today in it. */
    week: 'The week of the event',
    today: 'today',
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
    fileName: 'doodle.exe · LCS Paint',
    empty: 'Nothing on the board yet.',
    /** After how many have the board open, like "3 drawing"; left off while it's only you. */
    drawing: 'drawing',
    toolsLabel: 'Paint tools',
    tools: {
      pencil: 'Pencil',
      brush: 'Brush',
      eraser: 'Eraser',
      rectangle: 'Rectangle',
      circle: 'Circle',
      line: 'Line',
      arrow: 'Arrow',
    },
    /** The button that opens the four shapes. */
    shapes: 'Shapes',
    colorsLabel: 'Colours',
    /** Read out after the tool and its width, on the button that makes it wider. */
    widthHint: 'make it wider',
    colors: { pink: 'Pink', orange: 'Orange', yellow: 'Yellow', blue: 'Blue', sky: 'Sky blue', white: 'White' },
    /** On a phone the board scrolls with the page until a tool is tapped; Done gives the page back. */
    tapToDraw: 'Tap the pencil to draw',
    done: 'Done',
    problems: {
      drawingOff: 'Drawing is off for now.',
      slowDown: 'Slow down a little, then draw again.',
      failed: "That one didn't save. Try again.",
    },
  },
  poll: {
    fileName: '#announcements · poll',
    /** After the vote count until the vote is in. */
    pickHint: 'pick one, then vote',
    closed: 'closed',
    yourPick: 'your pick',
    /** The button that sends the pick, and what it says while it does. */
    submit: 'Vote',
    sending: 'Sending…',
    problems: {
      closed: 'This poll just closed.',
      slowDown: 'Too many votes from here. Try again in a few minutes.',
      failed: "Your vote didn't go through. Try again.",
    },
  },
  /**
   * The folders on the desktop that open pages elsewhere, in order. drafts comes after them and opens in a window
   * (`content/folders.ts`), then about.txt in Notepad and doodle.exe.
   */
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
  /** doodle.exe on the desktop, last: it opens LCS Paint, which everyone draws on at once, over the call's row. */
  doodle: { label: 'doodle.exe', badge: 'LIVE' },
  /**
   * The buttons on a window's dots, read out before the window's name. `move` is read after a home window's name
   * on its title bar, which the arrow keys move.
   */
  windowButtons: {
    close: 'Close',
    minimize: 'Minimize',
    move: 'move it with the arrow keys',
  },
  /**
   * The dock: its name for screen readers, and the name under each window's button in it. A home window's button
   * shows once it is minimized or closed; another window's while it runs.
   */
  dock: {
    label: 'Dock',
    apps: {
      call: 'crew-cam',
      poll: 'poll',
      terminal: 'terminal',
      next: 'next-up',
      arcade: 'arcade.exe',
      game: 'game',
      doodle: 'doodle.exe',
      drafts: 'drafts',
      photos: 'Photos',
      slides: 'Slides',
      about: 'about.txt',
      bin: 'Recycle Bin',
    },
    /** Read out after a window's name while it is minimized, which the dot under it shows. */
    running: 'minimized',
  },
  /** The sticky note's heading; its lines are the ones execs write in the admin. */
  stickyHeading: 'to do',
  /** The notification a first visit gets once, side by side: what the desktop does and where to start. */
  welcome: {
    from: 'LCS',
    title: 'Welcome to the LCS desktop',
    body: 'Open icons, drag windows by their title bars, and find it all in the dock.',
    close: 'Dismiss',
  },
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
    teamLink: { command: 'open team/', hint: 'click to open', href: '/#team' },
  },
} as const satisfies {
  call: Readonly<Record<string, string | readonly string[]>>;
  nextUp: Readonly<{
    fileName: string;
    caption: string;
    addToCalendar: string;
    nothing: string;
    poster: string;
    week: string;
    today: string;
    allEvents: Readonly<{ label: string; href: string }>;
  }>;
  terminal: Readonly<{ fileName: string; entries: readonly TerminalEntry[]; lastCommand: string }>;
  paint: Readonly<{
    fileName: string;
    empty: string;
    drawing: string;
    toolsLabel: string;
    tools: Readonly<Record<DoodleTool, string>>;
    shapes: string;
    colorsLabel: string;
    widthHint: string;
    colors: Readonly<Record<DoodleColor, string>>;
    tapToDraw: string;
    done: string;
    problems: Readonly<{ drawingOff: string; slowDown: string; failed: string }>;
  }>;
  poll: Readonly<{
    fileName: string;
    pickHint: string;
    closed: string;
    yourPick: string;
    submit: string;
    sending: string;
    problems: Readonly<{ closed: string; slowDown: string; failed: string }>;
  }>;
  icons: readonly DesktopIcon[];
  doodle: Readonly<{ label: string; badge: string }>;
  windowButtons: Readonly<{ close: string; minimize: string; move: string }>;
  dock: Readonly<{ label: string; apps: Readonly<Record<DockApp, string>>; running: string }>;
  stickyHeading: string;
  welcome: Readonly<{ from: string; title: string; body: string; close: string }>;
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
