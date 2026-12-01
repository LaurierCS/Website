/**
 * The "On the page" tab of an event's edit page: the lists its page on the site shows besides the speakers (what's
 * in store, partners, resources and last time). Each panel saves by itself, so it is only shown once the event
 * exists.
 */
import type { Event } from '../../types/event';
import { EventLastTimePanel } from './EventLastTimePanel';
import { EventPartnersPanel } from './EventPartnersPanel';
import { EventResourcesPanel } from './EventResourcesPanel';
import { EventTopicsPanel } from './EventTopicsPanel';

export function EventExtras({ event }: { event: Event }) {
  return (
    // The same columns as the form on Details, so the panels sit where its sheet does.
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="grid gap-6">
        <EventTopicsPanel eventId={event.id} />
        <EventPartnersPanel eventId={event.id} />
        <EventResourcesPanel eventId={event.id} />
        <EventLastTimePanel event={event} />
      </div>
    </div>
  );
}
