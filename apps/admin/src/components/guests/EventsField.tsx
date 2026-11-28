/**
 * The events a guest speaks at: each as a chip that can be taken off, and a list to add another. Their photos can
 * only be tagged with them at these events.
 */
import { X } from 'lucide-react';
import { useEvents } from '../../hooks/useEvents';
import { shortEventDay } from '../../lib/time/dates';
import { FIELD_INPUT } from '../ui/field-styles';

type EventsFieldProps = {
  value: readonly string[];
  onChange: (eventIds: string[]) => void;
};

export function EventsField({ value, onChange }: EventsFieldProps) {
  const events = useEvents();
  const byId = new Map((events.data ?? []).map((event) => [event.id, event]));
  const notYet = (events.data ?? []).filter((event) => !value.includes(event.id));

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-display text-base font-bold text-white">Speaks at</legend>
      <p className="-mt-1 text-sm text-text-2">Only the speakers of an event can be tagged in its photos.</p>
      {events.status === 'error' && <p className="text-sm text-danger-soft">Events couldn't be loaded.</p>}
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((id) => {
            const event = byId.get(id);
            const name = event ? `${event.title} (${shortEventDay(event.date)})` : 'An event';
            return (
              <li
                key={id}
                className="flex items-center gap-1 rounded-full bg-orange py-1 pr-1 pl-3 font-display font-bold text-ink"
              >
                {name}
                <button
                  type="button"
                  aria-label={`Take them off ${name}`}
                  onClick={() => onChange(value.filter((eventId) => eventId !== id))}
                  className="grid size-8 place-items-center rounded-full hover:bg-ink/10"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <select
        aria-label="Add an event"
        className={FIELD_INPUT}
        disabled={notYet.length === 0}
        value=""
        onChange={(pick) => onChange([...value, pick.target.value])}
      >
        <option value="">{events.status === 'pending' ? 'Loading events…' : 'Add an event…'}</option>
        {notYet.map((event) => (
          <option key={event.id} value={event.id}>
            {`${event.title} (${shortEventDay(event.date)})`}
          </option>
        ))}
      </select>
    </fieldset>
  );
}
