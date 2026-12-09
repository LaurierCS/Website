/**
 * Everything the home page reads from Supabase, kept between visits (`lib/site-versions.ts`): each piece is read
 * again only once the data it comes from has changed, so an edit in the admin shows on the next visit without
 * every visit reading every table.
 */
import { UnavailableError } from '../errors';
import { postersByKind } from '../posters';
import { keptUntilChanged, toSiteVersions, type SiteVersions } from '../site-versions';
import { getSupabase } from '../supabase';
import { crews } from '../team';
import { desktopLink, getHomeSettings, getOpenPoll, listBoardStrokes } from './desktop';
import { listClubEvents, listEventPosters } from './events';
import { listTeamPhotos } from './photos';
import { latestMtpEdition } from './speakers';
import { listPublicTeam } from './team';

// Each piece, and the areas of data it comes from. The calendar and tickets get every event and the page picks the
// ones still to come on each visit, so the list never goes stale at midnight. Meet the Professionals takes its date,
// room and poster from the event, its speakers from the guests, and their photos from the photos.
const events = keptUntilChanged(['events'], listClubEvents);
const posterRows = keptUntilChanged(['events'], () => listEventPosters().then(postersByKind));
const mtpEdition = keptUntilChanged(['events', 'speakers', 'photos'], latestMtpEdition);
const teamCrews = keptUntilChanged(['team'], () => listPublicTeam().then(crews));
const teamPhotos = keptUntilChanged(['photos'], listTeamPhotos);
// The desktop hero's settings change only from the admin. Its board and poll are read on every visit: strokes and
// votes arrive all the time, and counting each one as a change would throw away everything else the home area keeps.
const homeSettings = keptUntilChanged(['home'], getHomeSettings);

/**
 * Each area's version number right now: the one small read every visit makes.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
async function readVersions(): Promise<SiteVersions> {
  const { data, error } = await getSupabase().schema('v2').from('site_data_versions').select('area, version');
  if (error) throw new UnavailableError('The site data versions could not be loaded.', { cause: error });
  return toSiteVersions(data);
}

/**
 * Every event, the event posters by kind, the latest Meet the Professionals, the public team by department and the
 * team photos, each read from Supabase only if it changed since it was last read. With `desktop`, also the desktop
 * hero's settings, the strokes on its board, its open poll and where its windows connect; the clubhouse hero needs
 * none of them.
 * @throws UnavailableError when Supabase cannot be reached or refuses a read.
 */
export async function readHomeData({ desktop }: Readonly<{ desktop: boolean }>) {
  const versions = await readVersions();
  const [allEvents, posters, mtp, team, photos, desk] = await Promise.all([
    events(versions),
    posterRows(versions),
    mtpEdition(versions),
    teamCrews(versions),
    teamPhotos(versions),
    desktop ? readDesktop(versions) : null,
  ]);
  return {
    events: allEvents,
    posterRows: posters,
    mtpEdition: mtp,
    teamCrews: team,
    teamPhotos: photos,
    desktop: desk,
  };
}

/** The desktop hero's settings, the open poll, and the board only when drawing is on: it is hidden otherwise. */
async function readDesktop(versions: SiteVersions) {
  const [settings, poll] = await Promise.all([homeSettings(versions), getOpenPoll()]);
  return { settings, poll, strokes: settings.drawingOn ? await listBoardStrokes() : [], link: desktopLink() };
}
