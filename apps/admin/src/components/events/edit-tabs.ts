/**
 * The tabs on an event's edit page: its details (the form), its speakers, the rest of what its page on the site
 * shows, and check-in at the door. The tab is in the URL (`?tab=speakers`), so it survives a refresh and a link
 * can open a tab. A new tab is one more entry here and its panel on the page.
 */
import { generatePath } from 'react-router';
import { PATHS } from '../../paths';
import { FEEDBACK_LABELS } from '../feedback/feedback-labels';

export const EDIT_TABS = ['details', 'speakers', 'page', 'checkin', 'feedback'] as const;
export type EditTab = (typeof EDIT_TABS)[number];

export const EDIT_TAB_LABELS: Readonly<Record<EditTab, string>> = {
  details: 'Details',
  speakers: 'Speakers',
  page: 'On the page',
  checkin: 'Check-in',
  feedback: FEEDBACK_LABELS.tab,
};

/** Shorter labels where a phone's tab strip has no room for the full one. */
export const EDIT_TAB_PHONE_LABELS: Readonly<Partial<Record<EditTab, string>>> = {
  page: 'Page',
};

/** The tab a URL asks for; Details when it asks for none, or for one there isn't. */
export function editTabFrom(value: string | null): EditTab {
  return EDIT_TABS.find((tab) => tab === value) ?? 'details';
}

/** The `?tab=` search for a tab; none for Details, the one the page opens on. */
export function editTabSearch(tab: EditTab): Record<string, string> {
  return tab === 'details' ? {} : { tab };
}

/** The address of an event's edit page open on `tab`, e.g. `/events/<id>?tab=checkin`. */
export function editEventLink(eventId: string, tab: EditTab): string {
  const search = new URLSearchParams(editTabSearch(tab)).toString();
  return `${generatePath(PATHS.editEvent, { id: eventId })}${search ? `?${search}` : ''}`;
}

/** The id of a tab and of its panel, so each can point at the other. */
export const tabId = (tab: EditTab) => `event-tab-${tab}`;
export const panelId = (tab: EditTab) => `event-panel-${tab}`;
