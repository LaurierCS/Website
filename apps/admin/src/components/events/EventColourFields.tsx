/**
 * The event's two colours on the event form, each typed as `#rrggbb` or picked, or left empty for the LCS
 * default (yellow and pink), with a preview of how its page wears them: the main colour on the poster frame and
 * its button, the second on the pills beside the title.
 */
import { RotateCcw } from 'lucide-react';
import type { FieldErrors, UseFormRegister, UseFormSetValue } from 'react-hook-form';
import type { EventFormValues } from '../../lib/form/event-form';
import { ACCENT_NAMES, DEFAULT_PALETTE, type PaletteColour, paletteColour } from '../../lib/ui/event-palette';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';

type ColourName = 'primaryColour' | 'secondaryColour';

type EventColourFieldsProps = {
  register: UseFormRegister<EventFormValues>;
  setValue: UseFormSetValue<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
  primaryColour: string;
  secondaryColour: string;
};

export function EventColourFields({ register, setValue, errors, primaryColour, secondaryColour }: EventColourFieldsProps) {
  const shown = (typed: string) => (/^#[0-9a-f]{6}$/i.test(typed) ? typed.toLowerCase() : null);
  const primary = paletteColour(shown(primaryColour), DEFAULT_PALETTE.primary);
  const secondary = paletteColour(shown(secondaryColour), DEFAULT_PALETTE.secondary);
  const field = (name: ColourName, label: string, value: string, fallback: string) => (
    <ColourField
      name={name}
      label={label}
      value={value}
      fallback={fallback}
      register={register}
      error={errors[name]?.message}
      onChange={(next) => setValue(name, next, { shouldDirty: true, shouldValidate: true })}
    />
  );

  return (
    <fieldset className="grid gap-4">
      <legend className="mb-2 font-display text-base font-bold text-white">Colours</legend>
      <p className="-mt-2 text-sm text-text-2">Leave them empty to use the LCS yellow and pink.</p>
      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_12rem]">
        {field('primaryColour', 'Main colour', primaryColour, ACCENT_NAMES[DEFAULT_PALETTE.primary])}
        {field('secondaryColour', 'Second colour', secondaryColour, ACCENT_NAMES[DEFAULT_PALETTE.secondary])}
        <PalettePreview primary={primary} secondary={secondary} />
      </div>
    </fieldset>
  );
}

type ColourFieldProps = {
  name: ColourName;
  label: string;
  value: string;
  /** What the default colour is called, e.g. "yellow". */
  fallback: string;
  register: UseFormRegister<EventFormValues>;
  error: string | undefined;
  onChange: (value: string) => void;
};

function ColourField({ name, label, value, fallback, register, error, onChange }: ColourFieldProps) {
  const id = `event-${name}`;
  return (
    <FormField id={id} label={label} error={error}>
      {(input) => (
        <div className="flex gap-2">
          {/* The browser's picker, beside the text box for a colour pasted from Figma. */}
          <input
            type="color"
            aria-label={`Pick the ${label.toLowerCase()}`}
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'}
            onChange={(event) => onChange(event.target.value)}
            className="h-13 w-14 shrink-0 cursor-pointer rounded-field border-2 border-line bg-deep p-1"
          />
          <input {...input} {...register(name)} spellCheck={false} className={FIELD_INPUT} placeholder={`LCS ${fallback}`} />
          {value !== '' && (
            <button
              type="button"
              aria-label={`Use LCS ${fallback} for the ${label.toLowerCase()}`}
              title={`Use LCS ${fallback}`}
              onClick={() => onChange('')}
              className="grid size-13 shrink-0 place-items-center rounded-field border-2 border-line text-text-2 transition-colors duration-150 hover:border-muted hover:text-white"
            >
              <RotateCcw aria-hidden="true" className="size-4.5" />
            </button>
          )}
        </div>
      )}
    </FormField>
  );
}

const TEXT = { dark: 'text-ink', light: 'text-white' } as const;

/** A small piece of the event's page in its colours. Decorative: the fields beside it say the same in words. */
function PalettePreview({ primary, secondary }: { primary: PaletteColour; secondary: PaletteColour }) {
  return (
    <div aria-hidden="true" className="grid gap-2 rounded-field border-2 p-3" style={{ borderColor: primary.colour }}>
      <span
        className={`w-fit rounded-tag px-2.5 py-1 font-display text-xs font-bold tracking-widest uppercase ${TEXT[secondary.text]}`}
        style={{ backgroundColor: secondary.colour }}
      >
        Snacks
      </span>
      <span
        className={`rounded-full px-4 py-2 text-center font-display text-sm font-bold ${TEXT[primary.text]}`}
        style={{ backgroundColor: primary.colour }}
      >
        Add to calendar
      </span>
    </div>
  );
}
