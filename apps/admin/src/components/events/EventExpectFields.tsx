/**
 * What to expect at the event, on the event form: the highlights the site shows as pills (food, snacks, drinks,
 * speaker series) and an optional dress code.
 */
import { Check } from 'lucide-react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { EventFormValues } from '../../lib/form/event-form';
import { EVENT_HIGHLIGHTS } from '../../types/event';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { HIGHLIGHT_NAMES } from '../../lib/ui/event-labels';

type EventExpectFieldsProps = {
  register: UseFormRegister<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
};

export function EventExpectFields({ register, errors }: EventExpectFieldsProps) {
  return (
    <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_14rem]">
      <fieldset>
        <legend className="mb-2 font-display text-base font-bold text-white">What to expect</legend>
        <div className="flex flex-wrap gap-2">
          {EVENT_HIGHLIGHTS.map((highlight) => (
            <label key={highlight} className="cursor-pointer">
              <input type="checkbox" value={highlight} {...register('highlights')} className="peer sr-only" />
              <span className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line px-4 font-display font-bold text-text-2 transition-[background-color,border-color,color,transform] duration-150 peer-checked:border-sky peer-checked:bg-sky peer-checked:text-blue-ink peer-focus-visible:shadow-(--focus-ring) hover:border-muted active:scale-97 [&>svg]:hidden peer-checked:[&>svg]:block">
                <Check aria-hidden="true" className="size-4" />
                {HIGHLIGHT_NAMES[highlight]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <FormField id="event-dress-code" label="Dress code" error={errors.dressCode?.message}>
        {(input) => <input {...input} {...register('dressCode')} className={FIELD_INPUT} placeholder="e.g. Business casual" />}
      </FormField>
    </div>
  );
}
