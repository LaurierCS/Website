/**
 * How a desktop icon answers the pointer and the keyboard, the same for the folders that open links and for the
 * icons that open windows (drafts, about.txt, doodle.exe, the Recycle Bin): a blue selection behind it, like a
 * desktop's, and a yellow ring for the keyboard. Under the pointer it shows the hand and grows a little, so it
 * reads as something to click. An icon stays selected while its window is on screen (`data-open`), and lets go
 * once the window is minimized, closed or behind another.
 */
/** A part of the desktop kept out of sight until its turn as the desktop starts up (`lib/desktop-boot.ts`). */
export const BOOTING = 'in-data-booting:opacity-0';

export const DESKTOP_ICON =
  'flex w-full max-w-24 cursor-pointer flex-col items-center gap-1.5 rounded-lg px-1 pt-1 pb-2 text-center text-white transition-[background-color,scale] duration-(--dur-fast) ease-(--ease-spring) hover:scale-105 hover:bg-blue/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow active:scale-95 data-open:bg-blue/25 motion-reduce:transition-none';
