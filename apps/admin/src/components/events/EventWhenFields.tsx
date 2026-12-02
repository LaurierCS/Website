/**
 * What kind of event it is and when, on the event form: the kind, the day, the start time and how long it runs.
 */
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { type EventFormValues, lengthOptions } from '../../lib/form/event-form';
import { EVENT_CATEGORIES } from '../../types/event';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { CATEGORY_NAMES } from '../../lib/ui/event-labels';

type EventWhenFieldsProps = {
  register: UseFormRegister<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
  /** The form as it was loaded, so a saved length that isn't a usual one stays a choice. */
  defaultValues: EventFormValues;
  /** The saved time when the picker can't show it (say, "TBD"). */
  unreadableTime: string | null;
};

export function EventWhenFields({ register, errors, defaultValues, unreadableTime }: EventWhenFieldsProps) {
  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2">
        <FormField id="event-category" label="Kind of event">
          {(input) => (
            <select {...input} {...register('category')} className={FIELD_INPUT}>
              {EVENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_NAMES[category]}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField id="event-date" label="Date" required error={errors.date?.message}>
          {(input) => <input {...input} {...register('date')} type="date" className={FIELD_INPUT} />}
        </FormField>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <FormField
          id="event-time"
          label="Time"
          hint={unreadableTime && `Saved as "${unreadableTime}". Pick a time to replace it, or leave this empty to keep it.`}
        >
          {(input) => <input {...input} {...register('time')} type="time" className={FIELD_INPUT} />}
        </FormField>
        <FormField id="event-length" label="Length" error={errors.length?.message}>
          {(input) => (
            <select {...input} {...register('length')} className={FIELD_INPUT}>
              {lengthOptions(defaultValues).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </FormField>
      </div>
    </>
  );
}
