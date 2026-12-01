/**
 * The tabs on an event's edit page: its details (the form), its speakers, and the rest of what its page on the
 * site shows. The tab is in the URL (`?tab=speakers`), so it survives a refresh and a link can open a tab. A new
 * tab is one more entry here and its panel on the page.
 */

export const EDIT_TABS = ['details', 'speakers', 'page'] as const;
export type EditTab = (typeof EDIT_TABS)[number];

export const EDIT_TAB_LABELS: Readonly<Record<EditTab, string>> = {
  details: 'Details',
  speakers: 'Speakers',
  page: 'On the page',
};

/** The tab a URL asks for; Details when it asks for none, or for one there isn't. */
export function editTabFrom(value: string | null): EditTab {
  return EDIT_TABS.find((tab) => tab === value) ?? 'details';
}

/** The `?tab=` search for a tab; none for Details, the one the page opens on. */
export function editTabSearch(tab: EditTab): Record<string, string> {
  return tab === 'details' ? {} : { tab };
}

/** The id of a tab and of its panel, so each can point at the other. */
export const tabId = (tab: EditTab) => `event-tab-${tab}`;
export const panelId = (tab: EditTab) => `event-panel-${tab}`;
