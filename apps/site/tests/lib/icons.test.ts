import { describe, expect, it } from 'vitest';
import { DOCUMENT_ICONS, FACT_ICONS, HIGHLIGHT_ICONS } from '../../src/components/event-page/event-looks';
import { DEFAULT_ICON, hasIcon, iconSvg } from '../../src/lib/icons';

describe('icons', () => {
  it('draws a Lucide icon by its name, hidden from screen readers', () => {
    const svg = iconSvg('door-open', 'size-5');

    expect(svg).toMatch(/^<svg [^>]*class="size-5"/);
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('<path');
  });

  it('draws the default icon for no name, or a name Lucide does not have', () => {
    expect(iconSvg(null, 'x')).toBe(iconSvg(DEFAULT_ICON, 'x'));
    expect(iconSvg('not-an-icon', 'x')).toBe(iconSvg(DEFAULT_ICON, 'x'));
  });

  it('has every icon the event page asks for', () => {
    const names = [DEFAULT_ICON, ...Object.values(HIGHLIGHT_ICONS), ...Object.values(DOCUMENT_ICONS), ...Object.values(FACT_ICONS)];
    expect(names.filter((name) => !hasIcon(name))).toEqual([]);
  });
});
