/**
 * The desktop's windows in the browser, and the dock that holds them.
 *
 * The windows that open from an icon (arcade.exe's game, doodle.exe, the folders and about.txt) are each a <dialog
 * data-window>. A button with `data-open-window` opens one (arcade.exe's start button also says which game,
 * `data-game`, and a folder's file which folder and file, `data-view-folder` and `data-view-file`, for Photos or
 * Slides) and one with `data-close-window` closes it; the window's own dots close and minimize it. A viewer opens
 * over the folder its file came from, which stays open behind it, out of reach, until the viewer goes. Side by
 * side (`wide`) the window grows out of what opened it into the middle of the desktop, over the rest of it (the
 * dialog itself, clear); a click on the desktop beside it minimizes it into the dock. Narrower, it covers the
 * screen as a modal, and a tap beside it closes it, unless it lands on a dock button under the modal, which then
 * works as if pressed.
 *
 * The four home windows (`data-home`) have a close and a minimize dot. Either sends the window into the dock, where
 * its button (`data-open-home`) brings it back. Each time, the layout hears of it (`HOME_EVENT`), so the others can
 * take the spot it left or make room as it comes back (`lib/desktop-arrange.ts`). The dock shows a button for every
 * window in it (`data-dock-item`), with a dot under those still running.
 *
 * Which window shows is `lib/desktop-windows.ts`; this puts it on the page, moves the windows in and out of the dock
 * (`lib/window-motion.ts`) and keeps the desktop through `lib/desktop-store.ts`.
 */
import { type Box, HOME_WINDOWS, type HomeWindow } from './desktop-layout';
import type { DesktopStore } from './desktop-store';
import {
  closeWindow,
  DESKTOP_WINDOWS,
  type DesktopWindow,
  FOLDER_WINDOWS,
  GAME_EVENT,
  type GameStart,
  HOME_EVENT,
  type HomeChange,
  type HomeMode,
  isRunning,
  minimizeWindow,
  NO_WINDOWS,
  openWindow,
  setHome,
  WINDOW_EVENT,
  VIEW_EVENT,
  type ViewStart,
  type WindowChange,
  WINDOWS_EVENT,
  type WindowsChange,
  type WindowState,
} from './desktop-windows';
import { oneOf } from './dom';
import { GAME_IDS, type GameId } from './games/game';
import { flight } from './window-motion';
import { boxOf, type Motion, play, release } from './window-play';

/**
 * Focus handed on as windows come and go (to a dock button, an icon, a title bar) leaves the page where it is. Left
 * to the browser, it scrolled whatever got focus fully into view: a jump the smooth scrolling didn't make, so the
 * next scroll skipped and stopped gliding. What gets focus is where the visitor just was anyway.
 */
const STILL: FocusOptions = { preventScroll: true };

/** What the windows need from the browser, passed in so tests can stand in for them. */
export type StageDeps = Readonly<{
  /** Whether the desktop is side by side, so a window opens over the desktop rather than covering the screen. */
  wide: () => boolean;
  /** Calls `listener` when the desktop goes from side by side to stacked, or back. */
  onWideChange: (listener: () => void) => void;
  store: DesktopStore;
  motion: () => Motion;
}>;

// A window that leaves with nowhere to go shrinks a little as it fades.
const SHRINK = { translate: '0px 0px', scale: '0.95 0.95' } as const;

export function wireWindows(root: HTMLElement, deps: StageDeps): void {
  const dialogs = new Map<DesktopWindow, HTMLDialogElement>(
    [...root.querySelectorAll<HTMLDialogElement>('dialog[data-window]')].map((dialog) => [
      oneOf(DESKTOP_WINDOWS, dialog.dataset.window ?? ''),
      dialog,
    ]),
  );
  const homes = new Map<HomeWindow, HTMLElement>(
    [...root.querySelectorAll<HTMLElement>('[data-home]')].map((element) => [
      oneOf(HOME_WINDOWS, element.dataset.home ?? ''),
      element,
    ]),
  );
  const dockItems = new Map<string, HTMLElement>(
    [...root.querySelectorAll<HTMLElement>('[data-dock-item]')].map((item) => [item.dataset.dockItem ?? '', item]),
  );
  const appsEnd = root.querySelector<HTMLElement>('[data-dock-apps-end]');
  const layout = root.querySelector<HTMLElement>('[data-layout]');

  let game: GameId | null = null;
  // Who opened each window, to give focus back to when it hides.
  const openers = new Map<DesktopWindow, HTMLElement>();
  // Each window's latest move; a move that ends after a newer one started leaves the window to the newer one.
  const moves = new Map<string, number>();
  let moveCount = 0;
  const nextMove = (id: string) => {
    moveCount += 1;
    moves.set(id, moveCount);
    return moveCount;
  };

  const windows = () => deps.store.get().windows;
  const home = () => deps.store.get().home;
  const frameOf = (dialog: HTMLDialogElement) => dialog.querySelector<HTMLElement>('[data-window-frame]') ?? dialog;
  const dockBox = (id: string): Box | null => {
    const item = dockItems.get(id);
    return item && !item.hidden ? boxOf(item) : null;
  };
  /** The dock button showing at (x, y) on the screen, if any. */
  const dockItemAt = (x: number, y: number): HTMLElement | null =>
    [...dockItems.values()].find((item) => {
      if (item.hidden) return false;
      const { left, top, right, bottom } = item.getBoundingClientRect();
      return right > left && x >= left && x <= right && y >= top && y <= bottom;
    }) ?? null;

  function show(dialog: HTMLDialogElement) {
    if (deps.wide()) dialog.show();
    else dialog.showModal();
  }

  /** Lays the dock out for the windows in it: a button for each, a dot under the ones still running. */
  function syncDock() {
    const { windows: state, home: modes } = deps.store.get();
    let apps = 0;
    for (const id of HOME_WINDOWS) {
      const item = dockItems.get(id);
      if (!item) continue;
      item.hidden = modes[id] === 'open';
      item.toggleAttribute('data-running', modes[id] === 'minimized');
      if (!item.hidden) apps += 1;
    }
    for (const id of DESKTOP_WINDOWS) {
      const item = dockItems.get(id);
      if (!item) continue;
      const running = isRunning(state, id);
      item.toggleAttribute('data-running', running);
      // The Recycle Bin always has its place at the end of the dock; the others are there only while they run.
      if (id === 'bin') continue;
      item.hidden = !running;
      if (running) apps += 1;
    }
    if (appsEnd) appsEnd.hidden = apps === 0;
  }

  /** Opens a window, growing it out of `from` (what opened it) when there is one. */
  function arrive(dialog: HTMLDialogElement, from: Box | null) {
    show(dialog);
    const frame = frameOf(dialog);
    // Minimized, it is still held shrunk into the dock: it grows from there, so it is measured where it rests.
    release(frame);
    const start = from ? flight(boxOf(frame), from) : undefined;
    void play(frame, { from: start, fade: 'in', feel: 'spring', speed: 'base' }, deps.motion());
  }

  /**
   * Closes a window, shrinking it into `into` (its button in the dock) when there is one, or just fading. The
   * dialog closes straight away: it stays on screen while it fades out (a discrete transition), as long as the
   * window takes to shrink, so the two leave together.
   */
  function leave(dialog: HTMLDialogElement, into: Box | null) {
    const frame = frameOf(dialog);
    const end = into ? flight(boxOf(frame), into) : SHRINK;
    dialog.close();
    void play(frame, { to: end, fade: 'out', feel: 'out', speed: into ? 'base' : 'fast' }, deps.motion());
  }

  /** Puts the icon windows' state on the page; `from` is where the one now showing grows out of. */
  function applyWindows(next: WindowState, from: Box | null = null) {
    const before = windows();
    deps.store.set({ ...deps.store.get(), windows: next });
    syncDock();
    for (const [id, dialog] of dialogs) {
      const shown = next.shown === id;
      // A folder behind a viewer stays on screen, but can't be reached until the viewer goes.
      const behind = next.under === id;
      if ((shown || behind) && !dialog.open) arrive(dialog, shown ? from : null);
      // Minimized, it shrinks into its button in the dock; closed, it fades where it is.
      if (!shown && !behind && dialog.open) leave(dialog, isRunning(next, id) ? dockBox(id) : null);
      dialog.inert = behind;
      const running = isRunning(next, id);
      if (shown !== (before.shown === id) || running !== isRunning(before, id)) {
        const change: WindowChange = { shown, running };
        // It bubbles, so what wraps the window (like doodle.exe's paint-board) hears it too.
        dialog.dispatchEvent(new CustomEvent(WINDOW_EVENT, { detail: change, bubbles: true }));
      }
      // An icon is selected only while its window is on screen: minimized or behind another, it lets go.
      for (const opener of root.querySelectorAll<HTMLElement>(`[data-open-window="${id}"]:not([data-dock-item])`)) {
        opener.toggleAttribute('data-open', shown);
      }
      // Hidden, the window's opener gets focus back, unless another window took the screen: the folder a viewer
      // was over coming back to the front doesn't count, since the opener is in it.
      const backTo = next.shown === null || next.shown === before.under;
      if (!shown && before.shown === id && backTo) openers.get(id)?.focus(STILL);
    }
    if (!isRunning(next, 'game')) game = null;
    // While a window is open over the desktop, what's under it can't be reached by the keyboard either.
    if (layout) layout.inert = next.shown !== null && deps.wide();
    const change: WindowsChange = { game };
    root.dispatchEvent(new CustomEvent(WINDOWS_EVENT, { detail: change }));
  }

  /** Tells the layout a home window has gone into the dock or come back out. */
  function homeChanged(id: HomeWindow, open: boolean) {
    const change: HomeChange = { id, open };
    layout?.dispatchEvent(new CustomEvent(HOME_EVENT, { detail: change }));
  }

  /** A home window into the dock, minimized or closed; once it is gone, the others can take its spot. */
  function sendHome(id: HomeWindow, mode: Exclude<HomeMode, 'open'>) {
    const element = homes.get(id);
    if (!element) return;
    deps.store.set({ ...deps.store.get(), home: setHome(home(), id, mode) });
    syncDock();
    const into = dockBox(id);
    const move = nextMove(id);
    const end = into ? flight(boxOf(element), into) : SHRINK;
    void play(element, { to: end, fade: 'out', feel: 'out', speed: 'base' }, deps.motion()).then(() => {
      if (moves.get(id) !== move || home()[id] === 'open') return;
      element.toggleAttribute('data-away', true);
      homeChanged(id, false);
    });
    dockItems.get(id)?.focus(STILL);
  }

  /** A home window back out of the dock, growing from its button there into its spot, the others making room. */
  function bringHome(id: HomeWindow) {
    const element = homes.get(id);
    if (!element) return;
    const from = dockBox(id);
    nextMove(id);
    deps.store.set({ ...deps.store.get(), home: setHome(home(), id, 'open') });
    element.toggleAttribute('data-away', false);
    syncDock();
    homeChanged(id, true);
    release(element);
    const start = from ? flight(boxOf(element), from) : undefined;
    void play(element, { from: start, fade: 'in', feel: 'spring', speed: 'base' }, deps.motion());
    element.querySelector<HTMLElement>('[data-drag-handle]')?.focus(STILL);
  }

  root.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const backHome = target?.closest<HTMLElement>('[data-open-home]');
    if (backHome) {
      bringHome(oneOf(HOME_WINDOWS, backHome.dataset.openHome ?? ''));
      return;
    }
    const closer = target?.closest<HTMLElement>('[data-close-window]');
    if (closer) {
      const id = oneOf(DESKTOP_WINDOWS, closer.dataset.closeWindow ?? '');
      // Focus stays on the button pressed, which becomes Press start again.
      openers.set(id, closer);
      applyWindows(closeWindow(windows(), id));
      return;
    }
    const opener = target?.closest<HTMLElement>('[data-open-window]');
    if (!opener) return;
    const id = oneOf(DESKTOP_WINDOWS, opener.dataset.openWindow ?? '');
    // Focus goes back to the icon that first opened the window, not to its button in the dock.
    const fromDock = opener.hasAttribute('data-dock-item');
    // Like a real dock, the button of the window on screen puts it away again, and keeps focus for another press.
    if (fromDock && windows().shown === id) {
      applyWindows(minimizeWindow(windows(), id));
      opener.focus(STILL);
      return;
    }
    if (!fromDock) openers.set(id, opener);
    // A new run starts from arcade.exe; the dock's button shows the game too, but brings back the run as it was.
    const chosen = fromDock ? undefined : opener.dataset.game;
    if (id === 'game' && chosen) {
      const pick = oneOf(GAME_IDS, chosen);
      const start: GameStart = { game: pick };
      game = pick;
      // The game's button in the dock shows the cartridge being played.
      dockItems.get('game')?.setAttribute('data-game', pick);
      dialogs.get('game')?.dispatchEvent(new CustomEvent(GAME_EVENT, { detail: start }));
    }
    // A folder's file tells its viewer what to show before it opens; from the dock, the viewer keeps what it had.
    const { viewFolder, viewFile } = opener.dataset;
    if (viewFolder !== undefined && viewFile !== undefined) {
      const view: ViewStart = { folder: oneOf(FOLDER_WINDOWS, viewFolder), file: Number(viewFile) };
      dialogs.get(id)?.dispatchEvent(new CustomEvent(VIEW_EVENT, { detail: view }));
    }
    applyWindows(openWindow(windows(), id), boxOf(opener));
  });

  for (const [id, element] of homes) {
    element.querySelector('[data-home-close]')?.addEventListener('click', () => sendHome(id, 'closed'));
    element.querySelector('[data-home-minimize]')?.addEventListener('click', () => sendHome(id, 'minimized'));
  }

  for (const [id, dialog] of dialogs) {
    const close = () => applyWindows(closeWindow(windows(), id));
    dialog.querySelector('[data-window-close]')?.addEventListener('click', close);
    dialog
      .querySelector('[data-window-minimize]')
      ?.addEventListener('click', () => applyWindows(minimizeWindow(windows(), id)));
    // Escape closes the window: the browser's own for a modal, a key listener for one over the desktop.
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      close();
    });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented && deps.wide()) close();
    });
    // The dialog itself covers the desktop round the window, so a click there (not on the window) minimizes it
    // into the dock, like clicking a real desktop; on a phone, with no dock, it closes it. Only a press that also
    // started there counts: a stroke or a drag that starts in the window and ends outside it lands its click on
    // the dialog too, and mustn't do either.
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (event) => {
      pressedOutside = event.target === dialog;
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog && pressedOutside) {
        // Narrower, the window covers the screen as a modal, over the dock still floating under it: a click on a
        // dock button there is meant for that button (its window's own minimizes it), not for the space beside.
        const dockItem = dockItemAt(event.clientX, event.clientY);
        if (dockItem) dockItem.click();
        else applyWindows(deps.wide() ? minimizeWindow(windows(), id) : closeWindow(windows(), id));
      }
      pressedOutside = false;
    });
  }

  // Going between side by side and stacked, the windows on screen reopen the other way, a folder behind a viewer
  // first so the viewer stays over it.
  deps.onWideChange(() => {
    const { shown, under } = windows();
    for (const id of [under, shown]) {
      const dialog = id ? dialogs.get(id) : undefined;
      if (!dialog?.open) continue;
      dialog.close();
      show(dialog);
    }
    if (layout) layout.inert = shown !== null && deps.wide();
  });

  // The desktop as it was left: home windows in the dock stay there, and the windows that were open come back.
  // Narrower, a window left showing waits minimized instead: covering a phone's screen the moment the page loads
  // would hide the page it came to see.
  for (const [id, element] of homes) element.toggleAttribute('data-away', home()[id] !== 'open');
  const kept = windows();
  deps.store.set({ ...deps.store.get(), windows: NO_WINDOWS });
  applyWindows(kept.shown && !deps.wide() ? minimizeWindow(kept, kept.shown) : kept);
}
