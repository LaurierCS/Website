/**
 * Editing an event, in tabs: Details (the form), Speakers, On the page (what's in store, partners, resources,
 * last time) and Check-in. It loads the event from the URL's id. Details saves only the fields the exec changed,
 * stamps the ticket "Reissued" and goes back to the list, which says what was saved; the other tabs each save on
 * their own. Every tab stays on the page while another is shown, so switching never loses what's been typed.
 * Check-in is the exception: it has nothing to type, so it is only built while open, which keeps its live
 * connection closed while the exec works on other tabs.
 */
import { type ReactNode, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { EditTabs } from '../components/events/EditTabs';
import { CheckinPanel } from '../components/checkin/CheckinPanel';
import { FeedbackPanel } from '../components/feedback/FeedbackPanel';
import { type EditTab, editTabFrom, editTabSearch, panelId, tabId } from '../components/events/edit-tabs';
import { EventExtras } from '../components/events/EventExtras';
import { EventForm } from '../components/events/EventForm';
import { EventSpeakersPanel } from '../components/events/EventSpeakersPanel';
import { Button } from '../components/ui/Button';
import { FormPageHeading } from '../components/ui/FormPageHeading';
import { useCheckinState } from '../hooks/useCheckin';
import { useEventHosts } from '../hooks/useEventHosts';
import { useEvent, useUpdateEvent } from '../hooks/useEvents';
import { messageFor, saveErrorFor } from '../lib/server/errors';
import { changedEventFields, formValuesFor, unreadableTime } from '../lib/form/event-form';
import { savedNotice } from '../lib/ui/saved-notice';
import { PATHS } from '../paths';
import type { Event } from '../types/event';

export function EditEventPage() {
  // The route is `/events/:id`, so the id is always there.
  const { id = '' } = useParams();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <FormPageHeading title="Edit event" back={{ to: PATHS.events, section: 'Events' }} />
      <div className="mt-8">
        <EventToEdit id={id} />
      </div>
    </main>
  );
}

/** The form once the event has loaded, or why there isn't one: still loading, failed, or no such event. */
function EventToEdit({ id }: { id: string }) {
  const event = useEvent(id);

  switch (event.status) {
    case 'pending':
      return (
        <div role="status" aria-label="Loading the event" className="h-96 animate-pulse rounded-card bg-card motion-reduce:animate-none" />
      );
    case 'error':
      return (
        <div role="alert">
          <p className="text-text-2">{messageFor(event.error)}</p>
          <Button variant="quiet" size="small" className="mt-4" onClick={() => void event.refetch()}>
            Try again
          </Button>
        </div>
      );
    case 'success':
      return event.data ? <EditForm event={event.data} /> : <NoSuchEvent />;
  }
}

function EditForm({ event }: { event: Event }) {
  const navigate = useNavigate();
  const update = useUpdateEvent(event);
  // The saved title, once saving has worked, for the list's "Saved" notice.
  const [savedTitle, setSavedTitle] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const tab = editTabFrom(params.get('tab'));
  const hosts = useEventHosts(event.id);
  const checkin = useCheckinState(event.id);

  return (
    <>
      <EditTabs
        current={tab}
        speakerCount={hosts.data?.length}
        checkinOpen={checkin?.kind === 'open'}
        onSelect={(next) => setParams(editTabSearch(next), { replace: true })}
      />
      <TabPanel tab="details" current={tab}>
        <EventForm
          kind="edit"
          defaultValues={formValuesFor(event)}
          unreadableTime={unreadableTime(event)}
          pictureUrl={event.pictureUrl}
          saving={update.isPending}
          error={update.isError ? saveErrorFor(update.error) : null}
          onSave={(values, changed, picture) =>
            update.mutate(
              { changes: changedEventFields(values, changed), picture },
              { onSuccess: () => setSavedTitle(values.title) },
            )
          }
          whenStamped={savedTitle === null ? null : () => navigate(PATHS.events, { state: savedNotice(savedTitle) })}
        />
      </TabPanel>
      <TabPanel tab="speakers" current={tab}>
        {/* The same columns as the form on Details, so the panel is as wide as its sheet. */}
        <div className="grid lg:grid-cols-[minmax(0,1fr)_24rem]">
          <EventSpeakersPanel eventId={event.id} />
        </div>
      </TabPanel>
      <TabPanel tab="page" current={tab}>
        <EventExtras event={event} />
      </TabPanel>
      <TabPanel tab="checkin" current={tab}>
        {tab === 'checkin' && <CheckinPanel event={event} />}
      </TabPanel>
      <TabPanel tab="feedback" current={tab}>
        {tab === 'feedback' && <FeedbackPanel eventId={event.id} />}
      </TabPanel>
    </>
  );
}

/** One tab's part of the page: hidden, not removed, while another tab is shown. */
function TabPanel({ tab, current, children }: { tab: EditTab; current: EditTab; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)} hidden={tab !== current} className="mt-8">
      {children}
    </div>
  );
}

function NoSuchEvent() {
  return (
    <div>
      <p className="text-text-2">There's no event at this address. It may have been deleted.</p>
      <Link
        to={PATHS.events}
        className="mt-4 inline-flex font-display text-lg font-bold text-sky underline-offset-4 hover:underline"
      >
        Back to Events
      </Link>
    </div>
  );
}
