/**
 * Everything about one photo, saved together: its focus point, description, event, the guests in it and whether
 * it's in the team credits. Only the speakers of its event can be added; a guest already tagged stays tagged even
 * if they don't speak there, so nothing is dropped without the exec taking it off.
 */
import { X } from 'lucide-react';
import { useState } from 'react';
import type { Choices } from '../../hooks/choices';
import { shortEventDay } from '../../lib/time/dates';
import type { Event } from '../../types/event';
import type { Guest } from '../../types/guest';
import type { SpeakersAt } from '../../types/speakers';
import { guestIdsOf, type Photo, type PhotoEdits } from '../../types/photo';
import { Button } from '../ui/Button';
import { ErrorBanner } from '../ui/ErrorBanner';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { Switch } from '../ui/Switch';
import { FocusPicker } from './FocusPicker';
import { SpeakersNote } from './SpeakersNote';

type PhotoFormProps = {
  photo: Photo;
  events: Choices<Event>;
  /** Every guest, for the names of the ones already tagged. */
  guests: Choices<Guest>;
  speakersAt: SpeakersAt;
  saving: boolean;
  error: string | null;
  /** Shows "Saved." until the next change. */
  saved: boolean;
  /** Called on every change, so the page can drop an old "Saved." or error. */
  onEdit: () => void;
  onSave: (edits: PhotoEdits) => void;
};

export function PhotoForm({ photo, events, guests, speakersAt, saving, error, saved, onEdit, onSave }: PhotoFormProps) {
  const [edits, setEdits] = useState<PhotoEdits>({
    description: photo.description,
    eventId: photo.eventId,
    isTeamPhoto: photo.isTeamPhoto,
    onEventPage: photo.onEventPage,
    focus: photo.focus,
    guestIds: guestIdsOf(photo),
  });
  const change = (changes: Partial<PhotoEdits>) => {
    setEdits((current) => ({ ...current, ...changes }));
    onEdit();
  };
  const guestById = new Map(typeof guests === 'string' ? [] : guests.map((guest) => [guest.id, guest]));
  const speakers = speakersAt([edits.eventId]);
  const offered = speakers.status === 'ready' ? speakers.guests : [];
  const untagged = offered.filter((guest) => !edits.guestIds.includes(guest.id));

  return (
    <form
      className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      onSubmit={(submit) => {
        submit.preventDefault();
        onSave({ ...edits, description: edits.description?.trim() || null });
      }}
    >
      <FocusPicker photo={photo} focus={edits.focus} onChange={(focus) => change({ focus })} />
      <div className="grid content-start gap-6">
        {error && <ErrorBanner title={error} body="Check your connection, then save again." />}
        <FormField
          id="photo-description"
          label="Description"
          hint="Its name here, and what screen readers say on the site."
        >
          {(input) => (
            <input
              {...input}
              className={FIELD_INPUT}
              value={edits.description ?? ''}
              onChange={(typed) => change({ description: typed.target.value })}
            />
          )}
        </FormField>
        <FormField
          id="photo-event"
          label="Event"
          hint={typeof events === 'string' ? "Events couldn't be loaded." : null}
        >
          {(input) => (
            <select
              {...input}
              className={FIELD_INPUT}
              disabled={typeof events === 'string'}
              value={edits.eventId ?? ''}
              onChange={(pick) => change({ eventId: pick.target.value || null })}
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
        <fieldset className="grid gap-3">
          <legend className="mb-2 font-display text-base font-bold text-white">Guests in it</legend>
          <ul className="flex flex-wrap gap-2">
            {edits.guestIds.map((id) => {
              const name = guestById.get(id)?.name ?? 'A guest';
              return (
                <li key={id} className="flex items-center gap-1 rounded-full bg-pink py-1 pr-1 pl-3 font-display font-bold text-ink">
                  {name}
                  <button
                    type="button"
                    aria-label={`Take ${name} off this photo`}
                    onClick={() => change({ guestIds: edits.guestIds.filter((guestId) => guestId !== id) })}
                    className="grid size-8 place-items-center rounded-full hover:bg-ink/10"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          <select
            aria-label="Add a guest"
            className={FIELD_INPUT}
            disabled={untagged.length === 0}
            value=""
            onChange={(pick) => change({ guestIds: [...edits.guestIds, pick.target.value] })}
          >
            <option value="">Add a guest…</option>
            {untagged.map((guest) => (
              <option key={guest.id} value={guest.id}>
                {guest.name}
              </option>
            ))}
          </select>
          <SpeakersNote speakers={speakers} />
        </fieldset>
        <div>
          <p className="mb-2 font-display text-base font-bold text-white">Team credits</p>
          <Switch
            checked={edits.isTeamPhoto}
            saving={false}
            label="Show this photo beside the team credits"
            stateText={edits.isTeamPhoto ? 'In the credits' : 'Not in them'}
            onChange={(isTeamPhoto) => change({ isTeamPhoto })}
          />
        </div>
        <div>
          <p className="mb-2 font-display text-base font-bold text-white">Event's page</p>
          <Switch
            checked={edits.onEventPage}
            saving={false}
            label="Show this photo on its event's page"
            stateText={edits.onEventPage ? 'On the page' : 'Not shown'}
            onChange={(onEventPage) => change({ onEventPage })}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" size="small" disabled={saving}>
            {saving ? 'Saving…' : 'Save photo'}
          </Button>
          {saved && <p role="status">Saved.</p>}
        </div>
      </div>
    </form>
  );
}
