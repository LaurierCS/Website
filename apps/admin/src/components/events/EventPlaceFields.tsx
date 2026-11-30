/**
 * Where an event is, on the event form: a switch for an online event, the building and room for an in-person
 * one, and the meeting link for an online one. Switching online greys the building and room out, since an online
 * event has neither. An old event with no building yet shows its free-text location under the picker.
 */
import { Link2 } from 'lucide-react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { useBuildings } from '../../hooks/useBuildings';
import type { EventFormValues } from '../../lib/form/event-form';
import type { EventFormat } from '../../types/event';
import { FIELD_INPUT, FIELD_INPUT_WITH_ICON } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { Switch } from '../ui/Switch';

type EventPlaceFieldsProps = {
  register: UseFormRegister<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
  format: EventFormat;
  /** The saved free-text location of an event that has no building yet, or empty. */
  oldLocation: string;
  onFormatChange: (format: EventFormat) => void;
};

export function EventPlaceFields({ register, errors, format, oldLocation, onFormatChange }: EventPlaceFieldsProps) {
  const buildings = useBuildings();
  const online = format === 'online';
  const buildingHint = buildings.isError
    ? "The buildings couldn't be loaded. Reload the page to try again."
    : !online && oldLocation
      ? `Saved as "${oldLocation}". Pick its building to replace it.`
      : null;

  return (
    <fieldset className="grid gap-4">
      <legend className="sr-only">Where</legend>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span aria-hidden="true" className="font-display text-base font-bold text-white">
          Where
        </span>
        <Switch
          checked={online}
          saving={false}
          label="Online event"
          stateText={online ? 'Online' : 'In person'}
          onChange={(checked) => onFormatChange(checked ? 'online' : 'in_person')}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <FormField id="event-building" label="Building" error={errors.buildingCode?.message} hint={buildingHint}>
          {(input) =>
            // Only once the list is here, so a saved building is one of the options when the form fills it in.
            buildings.data ? (
              <select {...input} {...register('buildingCode')} disabled={online} className={FIELD_INPUT}>
                <option value="">Not picked yet (Location TBA)</option>
                {buildings.data.map((building) => (
                  <option key={building.code} value={building.code}>
                    {building.name} ({building.code})
                  </option>
                ))}
              </select>
            ) : (
              <select {...input} disabled className={FIELD_INPUT}>
                <option>{buildings.isError ? 'Buildings unavailable' : 'Loading buildings…'}</option>
              </select>
            )
          }
        </FormField>
        <FormField id="event-room" label="Room" error={errors.room?.message}>
          {(input) => <input {...input} {...register('room')} disabled={online} className={FIELD_INPUT} placeholder="e.g. 201" />}
        </FormField>
      </div>

      {online && (
        <FormField
          id="event-meeting-link"
          label="Meeting link"
          icon={<Link2 className="size-5" />}
          hint="Zoom, Google Meet or Discord. Leave it empty until you have it."
          error={errors.meetingUrl?.message}
        >
          {(input) => (
            <input
              {...input}
              {...register('meetingUrl')}
              type="url"
              inputMode="url"
              className={`${FIELD_INPUT} ${FIELD_INPUT_WITH_ICON}`}
              placeholder="https://zoom.us/j/…"
            />
          )}
        </FormField>
      )}
    </fieldset>
  );
}
