/**
 * The two folders on the desktop that open in a window, and their files: drafts (Naomi's slides on the rebrand,
 * then the drawings it started from) and the Recycle Bin (screenshots and photos the club keeps for the laughs).
 * Each file is a row the way a table would hold it, in the folder's order, so the files can move to Supabase later
 * without the window changing. A new file is a picture in `assets/drafts` or `assets/recycle-bin` plus a row here.
 */
import type { ImageMetadata } from 'astro';
import type { FolderWindow, ViewerWindow } from '../lib/desktop-windows';
import naomi01 from '../assets/drafts/naomi/slide-01.webp';
import naomi02 from '../assets/drafts/naomi/slide-02.webp';
import naomi03 from '../assets/drafts/naomi/slide-03.webp';
import naomi04 from '../assets/drafts/naomi/slide-04.webp';
import naomi05 from '../assets/drafts/naomi/slide-05.webp';
import naomi06 from '../assets/drafts/naomi/slide-06.webp';
import naomi07 from '../assets/drafts/naomi/slide-07.webp';
import naomi08 from '../assets/drafts/naomi/slide-08.webp';
import naomi09 from '../assets/drafts/naomi/slide-09.webp';
import naomi10 from '../assets/drafts/naomi/slide-10.webp';
import naomi11 from '../assets/drafts/naomi/slide-11.webp';
import naomi12 from '../assets/drafts/naomi/slide-12.webp';
import brainstorm from '../assets/drafts/notes/notes_250831_154253_1.webp';
import logoIdeas from '../assets/drafts/notes/notes_40.webp';
import cocoSketch from '../assets/drafts/notes/screenshot_20250820_172042_samsung_notes.webp';
import campaign from '../assets/drafts/notes/screenshot_20251007_013837_samsung_notes.webp';
import birdSketches from '../assets/drafts/notes/screenshot_20251007_013853_samsung_notes.webp';
import postLayouts from '../assets/drafts/notes/screenshot_20251007_013916_samsung_notes.webp';
import carine from '../assets/recycle-bin/carine-mcdonalds.webp';
import chips from '../assets/recycle-bin/chips-for-dinner.webp';
import marketingList from '../assets/recycle-bin/marketing-list.webp';
import osmows from '../assets/recycle-bin/nobody-riding-for-osmows.webp';
import mintues from '../assets/recycle-bin/spooktacular-mintues.webp';
import thatInteresting from '../assets/recycle-bin/that-interesting.webp';
import hiringV0 from '../assets/recycle-bin/were-hiring-v0.webp';

/** One page of a file: its picture and what screen readers hear for it. */
export type FilePage = Readonly<{ image: ImageMetadata; alt: string }>;

/**
 * A file in a folder: its name as the desktop shows it and its pages, one for a picture and several for slides.
 * Slides show their kind (`badge`) on the thumbnail and who made them (`credit`) in the viewer. A picture made with
 * AI as a joke (`aiJoke`) says so on its thumbnail and in the viewer, so nobody takes it for something LCS posted.
 */
export type FolderFile = Readonly<{
  name: string;
  pages: readonly FilePage[];
  badge?: string;
  credit?: string;
  aiJoke?: boolean;
}>;

/**
 * A folder's window: its name, its colour (on the viewer's arrows), the path shown above its files, what follows
 * the count of its files, and for the Recycle Bin the Empty button and what it says instead of emptying.
 */
export type Folder = Readonly<{
  label: string;
  accent: 'orange' | 'pink';
  path?: string;
  note?: string;
  empty?: Readonly<{ button: string; refusal: string }>;
  files: readonly FolderFile[];
}>;

/** The window a file opens in: Slides for a deck of several pages, Photos for a picture. */
export const viewerOf = (file: FolderFile): ViewerWindow => (file.pages.length > 1 ? 'slides' : 'photos');

const picture = (name: string, image: ImageMetadata, alt: string): FolderFile => ({ name, pages: [{ image, alt }] });

export const FOLDERS = {
  drafts: {
    label: 'drafts',
    accent: 'orange',
    path: 'C:\\lcs\\drafts',
    files: [
      {
        name: 'naomi.pptx',
        badge: 'PPTX',
        credit: 'the rebrand story, by Naomi',
        pages: [
          {
            image: naomi01,
            alt: 'Laurier Computing Society 2025 rebrand, by Naomi Anderson, with the new logo and the three mascots',
          },
          {
            image: naomi02,
            alt: '8 months ago: a creative block in February 2025, and the first sketches and colours for a rebrand',
          },
          {
            image: naomi03,
            alt: 'Posters in the new look: Grow Code Join, two CP104 midterm reviews and We are hiring',
          },
          {
            image: naomi04,
            alt: '3 months ago: Naomi becomes VP of Marketing and maps the club with a personality slider',
          },
          { image: naomi05, alt: '2.5 months ago: four logo ideas go to the execs, and option 2 wins the vote' },
          { image: naomi06, alt: 'Back to 8 months ago: the winning logo was already in the February sketches' },
          {
            image: naomi07,
            alt: '2 months ago: mascot sketches drawn on a plane; Coco the parrot was first going to be a chicken',
          },
          { image: naomi08, alt: '2 months ago: Doug, Krill and Coco built square by square on an isometric grid' },
          { image: naomi09, alt: '1 month ago: the fonts, colours and doodles, tried out on a lanyard and a banner' },
          { image: naomi10, alt: '1 month ago: rolling out the new look, starting with the Welcome to LCS posts' },
          { image: naomi11, alt: 'The new look on a Students’ Union banner and the mascot naming contest posts' },
          { image: naomi12, alt: 'Present day: Naomi thanks the execs who helped bring the rebrand to life' },
        ],
      },
      picture(
        'Notes_250831_154253_1.png',
        brainstorm,
        'A long page of early brainstorm notes about computing and community, with LCS lettering in blue',
      ),
      picture(
        'Screenshot_20250820_172042_Samsung_Notes.png',
        cocoSketch,
        'Coco sketched as a blocky bird, with notes on its personality and five colour swatches',
      ),
      picture(
        'Screenshot_20251007_013837_Samsung_Notes.png',
        campaign,
        'Notes on four logo ideas and the Welcome to LCS campaign, with a sketch of Doug',
      ),
      picture(
        'Screenshot_20251007_013853_Samsung_Notes.png',
        birdSketches,
        'Sketches of Krill the penguin and Coco the parrot, with notes on who each one is',
      ),
      picture(
        'Screenshot_20251007_013916_Samsung_Notes.png',
        postLayouts,
        'Layouts sketched for the Welcome to LCS Instagram posts',
      ),
      picture(
        'notes_40.png',
        logoIdeas,
        'New logo ideas numbered 1 to 4: a heart chip, LCS in a box, LCS in brackets and plain LCS',
      ),
    ],
  },
  bin: {
    label: 'Recycle Bin',
    accent: 'pink',
    note: 'nobody would let us delete',
    empty: { button: 'Empty Recycle Bin', refusal: 'Can’t. Too sentimental.' },
    files: [
      picture(
        'marketing_list.png',
        marketingList,
        'A Discord message of Marketing’s to-do list, which turns into a plea to keep the red wine',
      ),
      picture(
        'carine_mcdonalds.png',
        carine,
        'A Discord message tagging Carine, whose status says Order McDonald’s, trending',
      ),
      picture(
        'you_not_getting_a_bite.jpg',
        chips,
        'A late-night photo in a campus hallway: a member at a table with bags of chips and a Gatorade',
      ),
      picture(
        'spooktacular_mintues.jpg',
        mintues,
        'A printed Spooktacular poster with minutes spelled mintues, and someone asking if anyone will notice',
      ),
      picture(
        'were_hiring_v0.bmp',
        hiringV0,
        'The first We’re hiring poster: LCS drawn with a mouse in Paint, and Apply Now!!!!!!!!',
      ),
      picture(
        'nobody_riding_for_osmows.png',
        osmows,
        'A Discord message from Naomi, fried by a screenshot of Maximus asking why no one is riding out for Osmow’s',
      ),
      picture(
        'what_could_be_that_interesting.png',
        thatInteresting,
        'Discord photos of members crowding round one laptop in a classroom, and Nick asking what could be that interesting',
      ),
    ],
  },
} as const satisfies Readonly<Record<FolderWindow, Folder>>;

/**
 * The words the folder windows and the windows their files open in share: the folder's count, the viewers' names,
 * arrows and place, and the AI-joke labels.
 */
export const FOLDER_WINDOW = {
  items: 'items',
  viewers: { photos: 'Photos', slides: 'Slides' },
  /** Before the folder a file was opened from, under it in Photos or Slides. */
  from: 'from',
  previous: 'Previous',
  next: 'Next',
  slide: 'Slide',
  of: 'of',
  aiSticker: 'AI · joke',
  aiBanner: 'Made with AI as a joke. Never posted.',
} as const;
