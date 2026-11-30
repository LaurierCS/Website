/**
 * What every photo in an upload gets: an event, a guest in it, and whether it's a team photo. Each can be changed
 * on a single photo later, so these only save setting the same thing fifty times. The guest is one of the event's
 * speakers, so picking another event clears it.
 */
import type { Choices } from '../../hooks/choices';
import { shortEventDay } from '../../lib/time/dates';
import type { Event } from '../../types/event';
import type { Speakers } from '../../types/speakers';
import type { BatchDefaults } from '../../types/photo';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { Switch } from '../ui/Switch';
import { SpeakersNote } from './SpeakersNote';

type BatchDefaultsFieldsProps = {
  defaults: BatchDefaults;
  events: Choices<Event>;
  /** The speakers of the chosen event, the only guests that can be picked. */
  speakers: Speakers;
  onChange: (defaults: BatchDefaults) => void;
};

export function BatchDefaultsFields({ defaults, events, speakers, onChange }: BatchDefaultsFieldsProps) {
  return (
    <fieldset className="grid gap-6 rounded-card border border-line bg-card p-6 sm:grid-cols-3">
      <legend className="sr-only">For every photo in this upload</legend>
      <FormField
        id="batch-event"
        label="Event"
        hint={hintFor(events, "Events couldn't be loaded. Set them on each photo later.")}
      >
        {(input) => (
          <select
            {...input}
            className={FIELD_INPUT}
            disabled={typeof events === 'string'}
            value={defaults.eventId ?? ''}
            onChange={(change) => onChange({ ...defaults, eventId: change.target.value || null, guestId: null })}
          >
            <option value="">No event yet</option>
            {typeof events !== 'string' &&
              events.map((event) => (
                <option key={event.id} value={event.id}>
                  {`${event.title} (${shortEventDay(event.date)})`}
                </option>
              ))}
          </select>
        )}
      </FormField>
      <div className="grid content-start gap-2">
        <FormField id="batch-guest" label="Guest in every photo">
          {(input) => (
            <select
              {...input}
              className={FIELD_INPUT}
              disabled={speakers.status !== 'ready'}
              value={defaults.guestId ?? ''}
              onChange={(change) => onChange({ ...defaults, guestId: change.target.value || null })}
            >
              <option value="">Nobody</option>
              {speakers.status === 'ready' &&
                speakers.guests.map((guest) => (
                  <option key={guest.id} value={guest.id}>
                    {guest.name}
                  </option>
                ))}
            </select>
          )}
        </FormField>
        <SpeakersNote speakers={speakers} />
      </div>
      <div>
        <p className="mb-2 font-display text-base font-bold text-white">Team credits</p>
        <Switch
          checked={defaults.isTeamPhoto}
          saving={false}
          label="Show these photos beside the team credits"
          stateText={defaults.isTeamPhoto ? 'Team photos' : 'Not team'}
          onChange={(isTeamPhoto) => onChange({ ...defaults, isTeamPhoto })}
        />
      </div>
      <div>
        <p className="mb-2 font-display text-base font-bold text-white">Event's page</p>
        <Switch
          checked={defaults.onEventPage}
          saving={false}
          label="Show these photos on their event's page"
          stateText={defaults.onEventPage ? 'On the page' : 'Not shown'}
          onChange={(onEventPage) => onChange({ ...defaults, onEventPage })}
        />
      </div>
    </fieldset>
  );
}

function hintFor(choices: Choices<unknown>, failed: string): string | null {
  if (choices === 'loading') return 'Loading…';
  if (choices === 'failed') return failed;
  return null;
}
