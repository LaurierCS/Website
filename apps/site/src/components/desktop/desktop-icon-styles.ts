/**
 * How a desktop icon answers the pointer and the keyboard, the same for the folders that open links and for
 * about.txt, which opens Notepad: a blue selection behind it, like a desktop's, and a yellow ring for the keyboard.
 * A file whose window is open (`data-open`) stays selected.
 */
export const DESKTOP_ICON =
  'flex w-full max-w-24 flex-col items-center gap-1.5 rounded-lg px-1 pt-1 pb-2 text-center text-white transition-[background-color,scale] duration-(--dur-fast) ease-(--ease-spring) hover:bg-blue/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow active:scale-95 data-open:bg-blue/25 motion-reduce:transition-none';
