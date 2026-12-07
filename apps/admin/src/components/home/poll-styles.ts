/**
 * Each poll option's colour, by its position: the order the home page's poll uses too, so an option looks the
 * same in the admin and on the site. A bar is its accent, faded, with the count in the accent itself.
 */
type OptionLook = Readonly<{ bar: string; text: string }>;

const OPTION_LOOKS: readonly OptionLook[] = [
  { bar: 'bg-yellow/35', text: 'text-yellow' },
  { bar: 'bg-pink/35', text: 'text-pink' },
  { bar: 'bg-sky/35', text: 'text-sky' },
  { bar: 'bg-orange/35', text: 'text-orange' },
];

/** The look for the option at `position` (1 for the first). */
export function optionLook(position: number): OptionLook {
  return OPTION_LOOKS[(position - 1) % OPTION_LOOKS.length] ?? OPTION_LOOKS[0]!;
}
