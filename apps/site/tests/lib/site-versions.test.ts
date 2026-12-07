import { describe, expect, it, vi } from 'vitest';
import { keptUntilChanged, toSiteVersions, type SiteVersions } from '../../src/lib/site-versions';

const VERSIONS: SiteVersions = { events: 3, team: 7, speakers: 1, photos: 0, home: 2 };

describe('toSiteVersions', () => {
  it("reads each area's number, ignoring areas the site doesn't read", () => {
    const rows = [
      { area: 'team', version: 7 },
      { area: 'events', version: 3 },
      { area: 'speakers', version: 1 },
      { area: 'photos', version: 0 },
      { area: 'home', version: 2 },
      { area: 'sponsors', version: 9 },
    ];
    expect(toSiteVersions(rows)).toEqual(VERSIONS);
  });

  it('stops, naming the area, when a row is missing', () => {
    expect(() => toSiteVersions([{ area: 'events', version: 3 }])).toThrow(/no row for "team"/);
  });
});

describe('keptUntilChanged', () => {
  it('reads once and hands back the same result while its areas keep their numbers', async () => {
    const read = vi.fn(async () => ['Ana Park']);
    const team = keptUntilChanged(['team'], read);
    expect(await team(VERSIONS)).toEqual(['Ana Park']);
    // Another area changing doesn't matter to it.
    expect(await team({ ...VERSIONS, events: 4 })).toEqual(['Ana Park']);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('reads again once one of its areas has a new number', async () => {
    const read = vi.fn().mockResolvedValueOnce('before').mockResolvedValueOnce('after');
    const speakers = keptUntilChanged(['speakers', 'photos'], read);
    expect(await speakers(VERSIONS)).toBe('before');
    expect(await speakers({ ...VERSIONS, photos: 1 })).toBe('after');
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('shares one read between visits at the same moment', async () => {
    const read = vi.fn(async () => 'posters');
    const posters = keptUntilChanged(['events'], read);
    await Promise.all([posters(VERSIONS), posters(VERSIONS)]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("doesn't keep a read that failed, so the next visit tries again", async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce('team');
    const team = keptUntilChanged(['team'], read);
    await expect(team(VERSIONS)).rejects.toThrow('down');
    expect(await team(VERSIONS)).toBe('team');
    expect(read).toHaveBeenCalledTimes(2);
  });
});
