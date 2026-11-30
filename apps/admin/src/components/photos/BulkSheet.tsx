/**
 * The sheet a bulk action opens over the wall: the one field that action needs, and the button that applies it
 * to every selected photo. If the change can't be made it says why and stays open, so it can be tried again.
 */
import { useState, type ReactNode } from 'react';
import { shortEventDay } from '../../lib/time/dates';
import type { Event } from '../../types/event';
import type { PhotoChanges } from '../../types/photo';
import type { Speakers } from '../../types/speakers';
import { Button } from '../ui/Button';
import { FIELD_INPUT } from '../ui/field-styles';
import { Sheet } from '../ui/Sheet';
import { SpeakersNote } from './SpeakersNote';

/** The actions on the selected photos that open a sheet. Delete asks in its own dialog instead. */
export type BulkAction = 'event' | 'guest' | 'describe' | 'credits' | 'page';

const TITLES: Readonly<Record<BulkAction, string>> = {
  event: 'Set the event',
  guest: 'Tag a guest',
  describe: 'Describe them',
  credits: 'Team credits',
  page: "Event's page",
};

type BulkSheetProps = {
  action: BulkAction;
  /** How many photos it applies to, in words, like "3 photos". */
  count: string;
  events: readonly Event[];
  /** The speakers of the selected photos' events, the only guests that can be tagged. */
  speakers: Speakers;
  /** True while a change is being saved. */
  busy: boolean;
  /** Why the last change couldn't be made, or null. */
  error: string | null;
  /** Applies `changes` to every selected photo; `said` is what the bar says once it's done. */
  onChange: (changes: PhotoChanges, said: string) => void;
  onTag: (guestId: string) => void;
  onClose: () => void;
};

export function BulkSheet({ action, count, events, speakers, busy, error, onChange, onTag, onClose }: BulkSheetProps) {
  const [eventId, setEventId] = useState('');
  const [guestId, setGuestId] = useState('');
  const [description, setDescription] = useState('');

  const fields = (() => {
    switch (action) {
      case 'event':
        return (
          <SheetForm
            label="Set event"
            disabled={busy}
            onSubmit={() => onChange({ eventId: eventId || null }, `Set the event on ${count}.`)}
          >
            <select
              aria-label="Event for the selected photos"
              className={FIELD_INPUT}
              value={eventId}
              onChange={(pick) => setEventId(pick.target.value)}
            >
              <option value="">No event</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>{`${event.title} (${shortEventDay(event.date)})`}</option>
              ))}
            </select>
          </SheetForm>
        );
      case 'guest':
        return (
          <SheetForm label="Tag guest" disabled={busy || !guestId} onSubmit={() => onTag(guestId)}>
            <select
              aria-label="Guest to tag"
              className={FIELD_INPUT}
              disabled={speakers.status !== 'ready'}
              value={guestId}
              onChange={(pick) => setGuestId(pick.target.value)}
            >
              <option value="">Choose a speaker</option>
              {speakers.status === 'ready' &&
                speakers.guests.map((guest) => (
                  <option key={guest.id} value={guest.id}>
                    {guest.name}
                  </option>
                ))}
            </select>
            <SpeakersNote speakers={speakers} />
          </SheetForm>
        );
      case 'describe':
        return (
          <SheetForm
            label="Save description"
            disabled={busy}
            onSubmit={() => onChange({ description: description.trim() || null }, `Described ${count}.`)}
          >
            <input
              aria-label="Description for the selected photos"
              className={FIELD_INPUT}
              value={description}
              placeholder="What's in them"
              onChange={(typed) => setDescription(typed.target.value)}
            />
            <p className="text-sm text-text-2">Every selected photo gets the same description.</p>
          </SheetForm>
        );
      case 'credits':
        return (
          <div className="grid gap-3 sm:flex">
            <Button
              variant="primary"
              size="small"
              disabled={busy}
              onClick={() => onChange({ isTeamPhoto: true }, `Put ${count} in the team credits.`)}
            >
              Add to team credits
            </Button>
            <Button
              variant="quiet"
              size="small"
              disabled={busy}
              onClick={() => onChange({ isTeamPhoto: false }, `Took ${count} out of the team credits.`)}
            >
              Take out of credits
            </Button>
          </div>
        );
      case 'page':
        return (
          <div className="grid gap-3 sm:flex">
            <Button
              variant="primary"
              size="small"
              disabled={busy}
              onClick={() => onChange({ onEventPage: true }, `Put ${count} on their event's page.`)}
            >
              Show on the event's page
            </Button>
            <Button
              variant="quiet"
              size="small"
              disabled={busy}
              onClick={() => onChange({ onEventPage: false }, `Took ${count} off their event's page.`)}
            >
              Take off the page
            </Button>
          </div>
        );
    }
  })();

  return (
    <Sheet kicker={`${count} selected`} title={TITLES[action]} closeLabel="Cancel" onClose={onClose}>
      {fields}
      {error && (
        <p role="alert" className="rounded-field bg-danger px-3 py-2 text-danger-ink">
          {`${error} Nothing was changed.`}
        </p>
      )}
    </Sheet>
  );
}

type SheetFormProps = { label: string; disabled: boolean; onSubmit: () => void; children: ReactNode };

/** A sheet's field (or fields) and the button that applies them. */
function SheetForm({ label, disabled, onSubmit, children }: SheetFormProps) {
  return (
    <form
      className="grid gap-3"
      onSubmit={(submit) => {
        submit.preventDefault();
        onSubmit();
      }}
    >
      {children}
      <Button type="submit" variant="primary" size="small" disabled={disabled} className="sm:w-fit">
        {label}
      </Button>
    </form>
  );
}
