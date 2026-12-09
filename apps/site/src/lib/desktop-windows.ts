/**
 * Which of the desktop's windows are on screen. The windows that open from an icon (arcade.exe's game, doodle.exe,
 * the two folders and about.txt) show one at a time, in the middle of the desktop: opening one minimizes the one
 * showing, the way a desktop puts a window behind another; minimizing keeps a window as it was, and closing ends it.
 * A game hidden either way pauses, to carry on from where it was when it comes back.
 *
 * A file opened from a folder opens in a viewer of its own, Photos for a picture or Slides for a deck, over the
 * folder, which stays open behind it (`under`). Minimizing or closing the viewer brings the folder back to the front.
 *
 * The four home windows (the call, the poll, next-up.ics and arcade.exe) are open, minimized into the dock, or
 * closed (`HomeState`). Either way the others can take their spot until they come back (`lib/desktop-layout.ts`).
 */
import { z } from 'zod';
import { HOME_WINDOWS, type HomeWindow } from './desktop-layout';
import { GameIdSchema } from './games/game';

export const DESKTOP_WINDOWS = ['game', 'doodle', 'drafts', 'bin', 'photos', 'slides', 'about'] as const;
export type DesktopWindow = (typeof DESKTOP_WINDOWS)[number];

/** The windows that are folders of files, opened from their icons on the desktop. */
export const FOLDER_WINDOWS = ['drafts', 'bin'] as const satisfies readonly DesktopWindow[];
export type FolderWindow = (typeof FOLDER_WINDOWS)[number];

/** The windows a folder's file opens in: Photos for a picture, Slides for a deck. */
export const VIEWER_WINDOWS = ['photos', 'slides'] as const satisfies readonly DesktopWindow[];
export type ViewerWindow = (typeof VIEWER_WINDOWS)[number];

/**
 * The window on screen, the folder left open behind it while it is a viewer opened from that folder (`under`), and
 * the windows minimized into the dock.
 */
export type WindowState = Readonly<{
  shown: DesktopWindow | null;
  under: FolderWindow | null;
  minimized: readonly DesktopWindow[];
}>;

export const NO_WINDOWS: WindowState = { shown: null, under: null, minimized: [] };

const without = (list: readonly DesktopWindow[], ...ids: readonly (DesktopWindow | null)[]) =>
  list.filter((each) => !ids.includes(each));
const isIn = <T extends DesktopWindow>(list: readonly T[], id: DesktopWindow | null): id is T =>
  list.some((each) => each === id);

/**
 * `id` on screen. A viewer opened over a folder leaves the folder open behind it, and one opened over the other
 * viewer takes its folder over; anything else showing is minimized behind `id`, a folder behind a viewer included.
 */
export function openWindow(state: WindowState, id: DesktopWindow): WindowState {
  if (state.shown === id) return state;
  if (isIn(VIEWER_WINDOWS, id)) {
    const under = isIn(FOLDER_WINDOWS, state.shown) ? state.shown : state.under;
    const behind = isIn(VIEWER_WINDOWS, state.shown) ? [state.shown] : [];
    return { shown: id, under, minimized: [...without(state.minimized, id, under), ...behind] };
  }
  const behind = [state.shown, state.under].filter((each): each is DesktopWindow => each !== null);
  return { shown: id, under: null, minimized: [...without(state.minimized, id, ...behind), ...behind] };
}

/**
 * `id` off the screen but kept as it was, to come back to; a folder it was open over comes back to the front. A
 * window that isn't showing stays as it is.
 */
export function minimizeWindow(state: WindowState, id: DesktopWindow): WindowState {
  if (state.shown !== id) return state;
  return { shown: state.under, under: null, minimized: [...without(state.minimized, id), id] };
}

/** `id` ended, whether showing, open behind a viewer or minimized; a folder it was over comes back to the front. */
export function closeWindow(state: WindowState, id: DesktopWindow): WindowState {
  if (state.shown === id) return { shown: state.under, under: null, minimized: without(state.minimized, id) };
  const under = state.under === id ? null : state.under;
  return { shown: state.shown, under, minimized: without(state.minimized, id) };
}

/** Whether `id` is still going: on screen, open behind a viewer, or minimized. One that isn't starts again. */
export function isRunning(state: WindowState, id: DesktopWindow): boolean {
  return state.shown === id || state.under === id || state.minimized.includes(id);
}

export const HOME_MODES = ['open', 'minimized', 'closed'] as const;
export type HomeMode = (typeof HOME_MODES)[number];
export type HomeState = Readonly<Record<HomeWindow, HomeMode>>;

/** Every home window open, as the desktop first shows. */
export const ALL_OPEN: HomeState = { call: 'open', poll: 'open', next: 'open', arcade: 'open' };

/** `id` open, minimized or closed; the others as they were. */
export function setHome(state: HomeState, id: HomeWindow, mode: HomeMode): HomeState {
  return state[id] === mode ? state : { ...state, [id]: mode };
}

/** The home windows in the dock: any minimized or closed, to bring back from there. */
export function inDock(state: HomeState): readonly HomeWindow[] {
  return HOME_WINDOWS.filter((id) => state[id] !== 'open');
}

/** The home windows on the desktop: the open ones. */
export function onTheDesktop(state: HomeState): readonly HomeWindow[] {
  return HOME_WINDOWS.filter((id) => state[id] === 'open');
}

/** Sent on a window's <dialog> when it shows or hides, or stops running, so what's inside can wake, pause or end. */
export const WINDOW_EVENT = 'desktop-window';
const WindowChangeSchema = z.object({ shown: z.boolean(), running: z.boolean() });
export type WindowChange = z.infer<typeof WindowChangeSchema>;

/** Sent on a viewer's window when a folder's file opens in it: which folder, and which of its files. */
export const VIEW_EVENT = 'desktop-view';
const ViewStartSchema = z.object({ folder: z.enum(FOLDER_WINDOWS), file: z.number().int().nonnegative() });
export type ViewStart = z.infer<typeof ViewStartSchema>;

/** Sent on the game's window when a game is started from arcade.exe, always as a new run. */
export const GAME_EVENT = 'arcade-game';
const GameStartSchema = z.object({ game: GameIdSchema });
export type GameStart = z.infer<typeof GameStartSchema>;

/**
 * Sent on the desktop's layout when a home window goes into the dock (`open` false) or comes back out of it, so the
 * other windows can make room for it, or take the room it left.
 */
export const HOME_EVENT = 'desktop-home';
const HomeChangeSchema = z.object({ id: z.enum(HOME_WINDOWS), open: z.boolean() });
export type HomeChange = z.infer<typeof HomeChangeSchema>;

/** Sent on the desktop after every change, with the game running, so arcade.exe can offer to close it. */
export const WINDOWS_EVENT = 'desktop-windows';
const WindowsChangeSchema = z.object({ game: GameIdSchema.nullable() });
export type WindowsChange = z.infer<typeof WindowsChangeSchema>;

const detailOf = <T>(schema: z.ZodType<T>, event: Event): T | null => {
  if (!(event instanceof CustomEvent)) return null;
  const parsed = schema.safeParse(event.detail);
  return parsed.success ? parsed.data : null;
};

export const readWindowChange = (event: Event) => detailOf(WindowChangeSchema, event);
export const readGameStart = (event: Event) => detailOf(GameStartSchema, event);
export const readViewStart = (event: Event) => detailOf(ViewStartSchema, event);
export const readWindowsChange = (event: Event) => detailOf(WindowsChangeSchema, event);
export const readHomeChange = (event: Event) => detailOf(HomeChangeSchema, event);
