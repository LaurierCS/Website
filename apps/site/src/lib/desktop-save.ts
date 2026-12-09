/**
 * The desktop as someone left it, kept on their device: where the home windows sit (and where those in the dock
 * were), which one is grown, which of them are open, minimized or closed, and which other windows are showing or
 * minimized. Coming back, the desktop is set out the
 * same way. A game is never kept, since its run lives only in the page, nor is Photos or Slides, which only show a
 * file opened from a folder: the folder comes back in its place. Anything stored that doesn't
 * read back as a desktop is ignored, and the desktop starts as it first looks.
 */
import { z } from 'zod';
import { FIRST_LAYOUT, type Layout, readLayout } from './desktop-layout';
import {
  ALL_OPEN,
  DESKTOP_WINDOWS,
  FOLDER_WINDOWS,
  HOME_MODES,
  type HomeState,
  NO_WINDOWS,
  onTheDesktop,
  VIEWER_WINDOWS,
  type DesktopWindow,
  type WindowState,
} from './desktop-windows';

export type SavedDesktop = Readonly<{ layout: Layout; home: HomeState; windows: WindowState }>;

export const FIRST_DESKTOP: SavedDesktop = { layout: FIRST_LAYOUT, home: ALL_OPEN, windows: NO_WINDOWS };

/** The key the desktop is kept under on the device. */
export const DESKTOP_KEY = 'lcs-desktop';

const ModeSchema = z.enum(HOME_MODES);
const WindowSchema = z.enum(DESKTOP_WINDOWS);
const SavedSchema = z.object({
  layout: z.unknown(),
  home: z.object({ call: ModeSchema, poll: ModeSchema, next: ModeSchema, arcade: ModeSchema }),
  windows: z.object({
    shown: WindowSchema.nullable(),
    under: z.enum(FOLDER_WINDOWS).nullable().default(null),
    minimized: z.array(WindowSchema),
  }),
});

// Windows that end with the page: the game's run, and the viewers, which show only a file opened from a folder.
const FLEETING: readonly DesktopWindow[] = ['game', ...VIEWER_WINDOWS];

/** Leaves out the windows that end with the page; a folder that was behind a viewer is the one showing. */
function keepable(windows: WindowState): WindowState {
  const shown = windows.shown !== null && FLEETING.includes(windows.shown) ? windows.under : windows.shown;
  const minimized = windows.minimized.filter((id) => !FLEETING.includes(id) && id !== shown);
  return { shown, under: null, minimized: [...new Set(minimized)] };
}

/** The desktop kept as `text`, or the first desktop when there's nothing kept or it can't be read. */
export function readDesktop(text: string | null): SavedDesktop {
  if (text === null) return FIRST_DESKTOP;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return FIRST_DESKTOP;
  }
  const parsed = SavedSchema.safeParse(value);
  if (!parsed.success) return FIRST_DESKTOP;
  const { home } = parsed.data;
  const layout = readLayout(parsed.data.layout, onTheDesktop(home));
  if (!layout) return FIRST_DESKTOP;
  return { layout, home, windows: keepable(parsed.data.windows) };
}

/** `desktop` as text to keep. */
export function writeDesktop(desktop: SavedDesktop): string {
  return JSON.stringify({ ...desktop, windows: keepable(desktop.windows) });
}
