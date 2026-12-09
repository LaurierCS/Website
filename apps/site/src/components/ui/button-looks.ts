/**
 * How the site's buttons look, shared by `ButtonLink` (a link) and `Button` (a form's button), so both press the
 * same. `primary` is the one main action in a section; `quiet` sits beside it. A new look is one more entry here.
 */

export const BUTTON_BASE =
  'inline-flex min-h-13 items-center justify-center rounded-full px-6.5 font-display text-lg font-extrabold whitespace-nowrap transition-[translate,scale,box-shadow,background-color] duration-(--dur-fast) ease-(--ease-spring) motion-reduce:transition-colors motion-reduce:hover:translate-y-0 motion-reduce:active:translate-y-0';

export const BUTTON_VARIANTS = {
  /** A key with a solid edge that lifts on hover and presses flat on click, like the admin's buttons. */
  primary:
    'bg-yellow text-ink shadow-key shadow-yellow-ink hover:-translate-y-0.5 hover:shadow-key-lifted active:translate-y-1 active:shadow-none',
  /** An outline that fills in on hover. */
  quiet: 'border-2 border-line text-white hover:bg-raised active:scale-97',
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;

/**
 * The primary key at the size that fits inside a desktop window, like arcade.exe's Press start. Off while
 * `disabled`, it stops lifting and fades.
 */
export const SMALL_KEY = [
  'inline-flex min-h-10 shrink-0 items-center rounded-full px-5 font-display text-sm font-extrabold uppercase transition-[translate,box-shadow,opacity] duration-(--dur-fast) ease-(--ease-spring) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none',
  BUTTON_VARIANTS.primary,
].join(' ');

/**
 * A smaller key that waits for a choice, like the poll's Vote: an outline until it gets a `data-accent`, then a
 * key in that accent's colour. It only presses while it isn't `disabled`.
 */
export const CHOICE_KEY = [
  'inline-flex min-h-6 shrink-0 items-center rounded-full border-2 border-line px-3.5 font-display text-xs font-extrabold text-muted uppercase transition-[translate,box-shadow,background-color,border-color,color] duration-(--dur-fast) ease-(--ease-spring) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:pointer-events-none motion-reduce:transition-none',
  'data-accent:border-transparent data-accent:text-ink data-accent:shadow-key enabled:hover:-translate-y-0.5 enabled:hover:shadow-key-lifted enabled:active:translate-y-1 enabled:active:shadow-none',
].join(' ');

/** The colours a `CHOICE_KEY` takes, one per accent, each with its darker edge. A new accent is one more entry. */
export const CHOICE_KEY_ACCENTS = {
  pink: 'data-[accent=pink]:bg-pink data-[accent=pink]:shadow-pink-ink',
  sky: 'data-[accent=sky]:bg-sky data-[accent=sky]:shadow-blue-ink',
  orange: 'data-[accent=orange]:bg-orange data-[accent=orange]:shadow-orange-ink',
  blue: 'data-[accent=blue]:bg-blue data-[accent=blue]:shadow-blue-ink',
} as const;

export type ChoiceAccent = keyof typeof CHOICE_KEY_ACCENTS;

/**
 * A square key with an arrow, in an accent's colour (`data-accent`, from `CHOICE_KEY_ACCENTS`), like a folder
 * viewer's previous and next. At the end of the line it's `disabled`: it stops pressing and fades.
 */
export const ARROW_KEY = [
  'grid size-9 shrink-0 place-items-center rounded-lg text-ink shadow-key transition-[translate,box-shadow,opacity] duration-(--dur-fast) ease-(--ease-spring) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40 disabled:shadow-none motion-reduce:transition-none',
  'enabled:hover:-translate-y-0.5 enabled:hover:shadow-key-lifted enabled:active:translate-y-1 enabled:active:shadow-none',
].join(' ');
