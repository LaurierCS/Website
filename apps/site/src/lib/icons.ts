/**
 * Lucide icons as SVG markup, drawn on the server so the page ships no icon code. Topic icons are saved in the
 * admin by their Lucide name ("door-open"); a name Lucide doesn't have (say, one it renamed) draws the default.
 */
import { icons } from 'lucide';

/** The icon a topic gets when it has none, or one Lucide no longer has: the same as the admin's. */
export const DEFAULT_ICON = 'sparkles';

const BASE_ATTRIBUTES = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': '2',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
  'aria-hidden': 'true',
} as const;

type IconNode = readonly (readonly [tag: string, attributes: Readonly<Record<string, string | number | undefined>>])[];
const ICONS: Readonly<Record<string, IconNode>> = icons;

/** "door-open" as Lucide's export name, "DoorOpen". */
function exportName(name: string): string {
  return name.replace(/(^|-)([a-z0-9])/g, (_, __, letter: string) => letter.toUpperCase());
}

const escape = (value: string | number) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const attributes = (pairs: Readonly<Record<string, string | number | undefined>>) =>
  Object.entries(pairs)
    .filter(([key, value]) => value !== undefined && key !== 'key')
    .map(([key, value]) => `${key}="${escape(value ?? '')}"`)
    .join(' ');

/** Whether Lucide has an icon by this name. */
export function hasIcon(name: string): boolean {
  return exportName(name) in ICONS;
}

/** The icon's SVG, decorative (hidden from screen readers), with `className` on it. Unknown names draw the default. */
export function iconSvg(name: string | null, className: string): string {
  const node = ICONS[exportName(name && hasIcon(name) ? name : DEFAULT_ICON)] ?? [];
  const children = node.map(([tag, pairs]) => `<${tag} ${attributes(pairs)}/>`).join('');
  return `<svg ${attributes({ ...BASE_ATTRIBUTES, class: className })}>${children}</svg>`;
}
