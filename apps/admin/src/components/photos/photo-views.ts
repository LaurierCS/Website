/**
 * The ways the Photos section lays out the same photos: by event, the team credits, or by speaker. The view is in
 * the URL (`?view=team`), so it survives a refresh and the back button. A new view is one more entry here and its
 * groups in `wall-groups.ts`.
 */
import { PATHS } from '../../paths';

export const PHOTO_VIEWS = ['events', 'team', 'speakers'] as const;
export type PhotoView = (typeof PHOTO_VIEWS)[number];

export const PHOTO_VIEW_LABELS: Readonly<Record<PhotoView, string>> = {
  events: 'By event',
  team: 'Team credits',
  speakers: 'Speakers',
};

/** The id a group on the wall goes by, so a link can take someone straight to it. */
export function groupAnchor(groupKey: string): string {
  return `group-${groupKey}`;
}

/** The link to Photos laid out as `view`, and straight to one group of it when `groupKey` is given. */
export function photoViewPath(view: PhotoView, groupKey?: string): string {
  const search = view === 'events' ? '' : `?view=${view}`;
  return `${PATHS.photos}${search}${groupKey ? `#${groupAnchor(groupKey)}` : ''}`;
}

/** The view a URL asks for; by event when it asks for none, or for one there isn't. */
export function viewFrom(value: string | null): PhotoView {
  return PHOTO_VIEWS.find((view) => view === value) ?? 'events';
}
