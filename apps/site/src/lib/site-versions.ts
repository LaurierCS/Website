/**
 * What the site reads from Supabase, kept between visits until it changes. Supabase keeps a version number for
 * each area of data (`v2.site_data_versions`) and adds 1 whenever that data changes. On a visit the site reads
 * only those numbers; a piece of data is read again only when one of the areas it comes from has a new number.
 * So nothing is read twice for nothing, and what's kept is never out of date.
 */
import { z } from 'zod';

/** The areas of data Supabase counts changes to. */
export const SITE_AREAS = ['events', 'team', 'speakers', 'photos', 'home'] as const;
export type SiteArea = (typeof SITE_AREAS)[number];

/** Each area's current version number. */
export type SiteVersions = Readonly<Record<SiteArea, number>>;

const VersionRowsSchema = z.array(z.object({ area: z.string(), version: z.number().int().nonnegative() }));

/**
 * The rows of `v2.site_data_versions` as each area's number. Rows for areas the site doesn't read are ignored.
 * @throws Error naming the area when a row is missing or a number isn't one.
 */
export function toSiteVersions(rows: unknown): SiteVersions {
  const parsed = VersionRowsSchema.parse(rows);
  const byArea = new Map(parsed.map((row) => [row.area, row.version]));
  const versionOf = (area: SiteArea): number => {
    const version = byArea.get(area);
    if (version === undefined) throw new Error(`v2.site_data_versions has no row for "${area}".`);
    return version;
  };
  return {
    events: versionOf('events'),
    team: versionOf('team'),
    speakers: versionOf('speakers'),
    photos: versionOf('photos'),
    home: versionOf('home'),
  };
}

/**
 * `read`, kept until one of `areas` changes: the returned function reads once, then hands back the same result
 * for as long as those areas' versions stay the same. Visits at the same moment share one read. A read that
 * fails isn't kept, so the next visit tries again.
 */
export function keptUntilChanged<T>(
  areas: readonly SiteArea[],
  read: () => Promise<T>,
): (versions: SiteVersions) => Promise<T> {
  let kept: Readonly<{ stamp: string; value: Promise<T> }> | null = null;
  return (versions) => {
    const stamp = areas.map((area) => versions[area]).join('.');
    if (kept && kept.stamp === stamp) return kept.value;
    const value = read();
    kept = { stamp, value };
    value.catch(() => {
      if (kept?.value === value) kept = null;
    });
    return value;
  };
}
