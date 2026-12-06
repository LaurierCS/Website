/**
 * The tab strip on an event's edit page (Details, Speakers, On the page, Check-in) and a link out to its photos.
 * They are real tabs for screen readers and keyboards: the arrow keys move between them, and only the chosen tab's
 * panel shows. Speakers carries how many the event has, once they've loaded, and Check-in a green dot while it is
 * open, so the door is one glance away from any tab.
 */
import { ArrowUpRight } from 'lucide-react';
import { type KeyboardEvent, useRef } from 'react';
import { Link } from 'react-router';
import { PATHS } from '../../paths';
import { EDIT_TAB_LABELS, EDIT_TAB_PHONE_LABELS, EDIT_TABS, type EditTab, panelId, tabId } from './edit-tabs';

type EditTabsProps = {
  current: EditTab;
  /** How many speakers the event has; left off until they've loaded. */
  speakerCount: number | undefined;
  /** Whether check-in is open right now. */
  checkinOpen: boolean;
  onSelect: (tab: EditTab) => void;
};

export function EditTabs({ current, speakerCount, checkinOpen, onSelect }: EditTabsProps) {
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

  // The strip scrolls sideways on a narrow phone. It hangs 2px over the wrapper's line so the chosen tab's
  // underline covers it, inside the strip, where it isn't clipped and can't make the strip scroll up and down.
  return (
    <div className="border-b-2 border-line">
      <div className="-mb-0.5 flex items-end gap-1 overflow-x-auto overflow-y-hidden">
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
              className="inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 border-b-4 border-transparent px-2.5 font-display text-base font-bold sm:px-4 sm:text-lg whitespace-nowrap text-text-2 transition-colors duration-150 hover:text-white aria-selected:border-pink aria-selected:font-extrabold aria-selected:text-white"
            >
              <TabLabel tab={tab} />
              {tab === 'speakers' && speakerCount !== undefined && speakerCount > 0 && (
                <span className="rounded-full bg-pink px-2 font-display text-sm font-extrabold text-ink">{speakerCount}</span>
              )}
              {tab === 'checkin' && checkinOpen && (
                <>
                  {' '}
                  <span className="sr-only">(open now)</span>
                  <span aria-hidden="true" className="size-2 rounded-full bg-live" />
                </>
              )}
            </button>
          ))}
        </div>
        <Link
          to={PATHS.photos}
          className="inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-4 border-transparent px-2.5 font-display text-base font-bold sm:px-4 sm:text-lg whitespace-nowrap text-text-2 transition-colors duration-150 hover:text-white"
        >
          Photos
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </div>
  );
}

/** A tab's label, or its shorter one on a phone. Screen readers always hear the full one. */
function TabLabel({ tab }: { tab: EditTab }) {
  const phoneLabel = EDIT_TAB_PHONE_LABELS[tab];
  if (phoneLabel === undefined) return EDIT_TAB_LABELS[tab];
  return (
    <>
      <span aria-hidden="true" className="sm:hidden">
        {phoneLabel}
      </span>
      <span className="max-sm:sr-only">{EDIT_TAB_LABELS[tab]}</span>
    </>
  );
}
