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
