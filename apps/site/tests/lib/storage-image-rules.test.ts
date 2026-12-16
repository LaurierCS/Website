import { describe, expect, it } from 'vitest';
import { skipsForSavings, skipBeforeConversion } from '../../../../supabase/scripts/image-rules.mjs';

describe('storage image backfill rules', () => {
  it('leaves event documents untouched', () => {
    expect(skipBeforeConversion({ bucket: 'event-media', path: 'abc/docs/agenda.png', size: 800_000, format: 'png', width: 2000, height: 1200 })).toBe('document folder');
  });

  it('preserves animated GIFs', () => {
    expect(skipBeforeConversion({ bucket: 'team-images', path: 'a.gif', size: 900_000, format: 'gif', pages: 8, width: 900, height: 900 })).toBe('animated GIF');
  });

  it('skips small images that fit their bucket limit', () => {
    expect(skipBeforeConversion({ bucket: 'team-images', path: 'a.webp', size: 149_999, format: 'webp', width: 800, height: 500 })).toBe('already small');
  });

  it('keeps small images when they exceed their bucket limit', () => {
    expect(skipBeforeConversion({ bucket: 'team-images', path: 'a.webp', size: 149_999, format: 'webp', width: 801, height: 500 })).toBeNull();
  });

  it('skips a conversion unless it saves at least twenty percent', () => {
    expect(skipsForSavings(1000, 801)).toBe(true);
    expect(skipsForSavings(1000, 800)).toBe(false);
  });
});
