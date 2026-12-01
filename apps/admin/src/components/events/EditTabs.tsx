/**
 * The tab strip on an event's edit page (Details, Speakers, On the page) and a link out to its photos. They are
 * real tabs for screen readers and keyboards: the arrow keys move between them, and only the chosen tab's panel
 * shows. Speakers carries how many the event has, once they've loaded.
 */
import { ArrowUpRight } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';
import { Link } from 'react-router';
import { PATHS } from '../../paths';
import { EDIT_TAB_LABELS, EDIT_TABS, type EditTab, panelId, tabId } from './edit-tabs';

type EditTabsProps = {
  current: EditTab;
  /** How many speakers the event has; left off until they've loaded. */
  speakerCount: number | undefined;
  onSelect: (tab: EditTab) => void;
};

export function EditTabs({ current, speakerCount, onSelect }: EditTabsProps) {
  const buttons = useRef<Partial<Record<EditTab, HTMLButtonElement | null>>>({});

  // Left and right (and Home and End) move between the tabs, the way a tab strip works everywhere else.
  function onKeyDown(event: KeyboardEvent) {
    const index = EDIT_TABS.indexOf(current);
    const steps: Readonly<Record<string, number>> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: EDIT_TABS.length - 1 };
    const next = steps[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const tab = EDIT_TABS[(next + EDIT_TABS.length) % EDIT_TABS.length] ?? current;
    onSelect(tab);
    buttons.current[tab]?.focus();
  }

  return (
    <div className="flex items-end gap-1 overflow-x-auto border-b-2 border-line">
      <div role="tablist" aria-label="Parts of the event" className="flex gap-1" onKeyDown={onKeyDown}>
        {EDIT_TABS.map((tab) => (
          <button
            key={tab}
            ref={(button) => {
              buttons.current[tab] = button;
            }}
            type="button"
            role="tab"
            id={tabId(tab)}
            aria-controls={panelId(tab)}
            aria-selected={tab === current}
            tabIndex={tab === current ? 0 : -1}
            onClick={() => onSelect(tab)}
            className="-mb-0.5 inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 border-b-4 border-transparent px-4 font-display text-lg font-bold whitespace-nowrap text-text-2 transition-colors duration-150 hover:text-white aria-selected:border-pink aria-selected:font-extrabold aria-selected:text-white"
          >
            {EDIT_TAB_LABELS[tab]}
            {tab === 'speakers' && speakerCount !== undefined && speakerCount > 0 && (
              <span className="rounded-full bg-pink px-2 font-display text-sm font-extrabold text-ink">{speakerCount}</span>
            )}
          </button>
        ))}
      </div>
      <Link
        to={PATHS.photos}
        className="-mb-0.5 inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-4 border-transparent px-4 font-display text-lg font-bold whitespace-nowrap text-text-2 transition-colors duration-150 hover:text-white"
      >
        Photos
        <ArrowUpRight aria-hidden="true" className="size-4" />
      </Link>
    </div>
  );
}
