/**
 * Everything on an event's page that is a list of its own, under the event form: topics, partners, resources and
 * last time. Each panel saves by itself, so it is only shown once the event exists.
 */
import type { Event } from '../../types/event';
import { EventHostsPanel } from './EventHostsPanel';
import { EventLastTimePanel } from './EventLastTimePanel';
import { EventPartnersPanel } from './EventPartnersPanel';
import { EventResourcesPanel } from './EventResourcesPanel';
import { EventTopicsPanel } from './EventTopicsPanel';

export function EventExtras({ event }: { event: Event }) {
  return (
    // The same columns as the form above, so the panels line up under its sheet.
    <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="grid gap-6">
        <h2 className="font-display text-2xl font-extrabold text-white">On the event's page</h2>
        <EventHostsPanel eventId={event.id} />
        <EventTopicsPanel eventId={event.id} />
        <EventPartnersPanel eventId={event.id} />
        <EventResourcesPanel eventId={event.id} />
        <EventLastTimePanel event={event} />
      </div>
    </div>
  );
}
