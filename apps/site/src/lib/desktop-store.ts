/**
 * The desktop's state while the page is open, shared by the parts that change it (the windows and moving them),
 * and kept on the device after every change so the desktop comes back the same way.
 */
import { DESKTOP_KEY, readDesktop, type SavedDesktop, writeDesktop } from './desktop-save';

/** Where the desktop is kept, passed in so tests can stand in for the browser's storage. */
export type Keeper = Readonly<{ read: (key: string) => string | null; write: (key: string, text: string) => void }>;

export type DesktopStore = Readonly<{
  get: () => SavedDesktop;
  /** Changes the desktop and keeps it. */
  set: (next: SavedDesktop) => void;
}>;

export function desktopStore(keeper: Keeper): DesktopStore {
  let desktop = readDesktop(keeper.read(DESKTOP_KEY));
  return {
    get: () => desktop,
    set: (next) => {
      desktop = next;
      keeper.write(DESKTOP_KEY, writeDesktop(next));
    },
  };
}
