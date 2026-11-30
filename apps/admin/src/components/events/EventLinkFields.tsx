/**
 * The event's links on the event form: its own link name on lauriercs.org, and its live stream or recording. The
 * hint under the link name always shows the whole address the event will have.
 */
import { Link2, Radio } from 'lucide-react';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { EventFormValues } from '../../lib/form/event-form';
import { FIELD_INPUT, FIELD_INPUT_WITH_ICON } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import type { EventSheetKind } from './event-sheets';

type EventLinkFieldsProps = {
  kind: EventSheetKind;
  register: UseFormRegister<EventFormValues>;
  errors: FieldErrors<EventFormValues>;
  /** The link name the event will have: the one typed, or else the saved or suggested one. */
  shownSlug: string;
  /** Why the last save was refused on the link name (it's taken), until the next save. */
  slugConflict: string | null;
};

export function EventLinkFields({ kind, register, errors, shownSlug, slugConflict }: EventLinkFieldsProps) {
  const address = `lauriercs.org/events/${shownSlug}`;
  const hint = kind === 'new' ? `${address}. Leave it empty to use that one.` : `${address}. Changing it breaks links already shared.`;

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <FormField
        id="event-slug"
        label="Link name"
        icon={<Link2 className="size-5" />}
        hint={hint}
        error={errors.slug?.message ?? slugConflict ?? undefined}
      >
        {(input) => (
          <input
            {...input}
            {...register('slug')}
            autoCapitalize="none"
            spellCheck={false}
            className={`${FIELD_INPUT} ${FIELD_INPUT_WITH_ICON}`}
            placeholder={shownSlug}
          />
        )}
      </FormField>
      <FormField
        id="event-stream"
        label="Live stream or recording"
        icon={<Radio className="size-5" />}
        hint="A YouTube link. The site shows Watch it live when there is one."
        error={errors.streamUrl?.message}
      >
        {(input) => (
          <input
            {...input}
            {...register('streamUrl')}
            type="url"
            inputMode="url"
            className={`${FIELD_INPUT} ${FIELD_INPUT_WITH_ICON}`}
            placeholder="https://youtube.com/live/…"
          />
        )}
      </FormField>
    </div>
  );
}
