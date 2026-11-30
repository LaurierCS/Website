/**
 * The form for a new event and for editing one, picture included: a job sheet at the LCS Print Shop, with the
 * ticket printer beside it showing the event's ticket as it is typed. It checks the fields with
 * `EventFormSchema`, shows problems under each field, and asks before you leave with unsaved changes. Saving is
 * the page's job (`onSave`); once it works the page sets `whenStamped`, the ticket is stamped, and that runs.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useShownPicture } from '../../hooks/useShownPicture';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import { type ChangedFields, EventFormSchema, type EventFormValues, suggestedSlug, ticketPreview } from '../../lib/form/event-form';
import type { SaveError } from '../../lib/server/errors';
import { clubToday } from '../../lib/time/dates';
import type { PictureChange } from '../../lib/ui/images';
import { PATHS } from '../../paths';
import { Button } from '../ui/Button';
import { ButtonLink } from '../ui/ButtonLink';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ErrorBanner } from '../ui/ErrorBanner';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { PictureField } from '../ui/PictureField';
import { SignedSheet } from '../ui/SignedSheet';
import { DescriptionField } from './DescriptionField';
import { EventColourFields } from './EventColourFields';
import { EventExpectFields } from './EventExpectFields';
import { EventLinkFields } from './EventLinkFields';
import { EventPlaceFields } from './EventPlaceFields';
import { EVENT_SHEETS, type EventSheetKind } from './event-sheets';
import { EventWhenFields } from './EventWhenFields';
import { TicketPrinter } from './TicketPrinter';

type EventFormProps = {
  /** Adding an event or editing one; it picks the wording in `EVENT_SHEETS`. */
  kind: EventSheetKind;
  defaultValues: EventFormValues;
  /** The saved time when the picker can't show it (say, "TBD"); it is kept unless a new time is picked. */
  unreadableTime: string | null;
  /** The picture saved now, if any. */
  pictureUrl: string | null;
  saving: boolean;
  /** Why the last save failed. */
  error: SaveError | null;
  onSave: (values: EventFormValues, changed: ChangedFields, picture: PictureChange) => void;
  /** Set by the page once saving has worked: the ticket is stamped, then this runs. Null until then. */
  whenStamped: (() => void) | null;
};

export function EventForm({ kind, defaultValues, unreadableTime, pictureUrl, saving, error, onSave, whenStamped }: EventFormProps) {
  const { register, handleSubmit, formState, control, setValue } = useForm({ resolver: zodResolver(EventFormSchema), defaultValues });
  // Every field, kept up to date as they are typed, for the ticket and the previews. React Hook Form types the
  // watched values as possibly missing, so they sit over the loaded ones.
  const values: EventFormValues = { ...defaultValues, ...useWatch({ control }) };
  const { errors, isDirty, dirtyFields } = formState;
  // The picture is a file, not text, so it lives beside the text fields rather than in React Hook Form.
  const [picture, setPicture] = useState<PictureChange>({ kind: 'keep' });
  const shownPicture = useShownPicture(pictureUrl, picture);
  const hasChanges = isDirty || picture.kind !== 'keep';
  const leave = useUnsavedChangesWarning(hasChanges);
  const sheet = EVENT_SHEETS[kind];
  const ticket = ticketPreview(values, unreadableTime, shownPicture, clubToday());
  const busy = saving || whenStamped !== null;
  const shownSlug = values.slug.trim() || defaultValues.slug || suggestedSlug(values.title, values.date);

  return (
    <form noValidate onSubmit={handleSubmit((submitted) => onSave(submitted, dirtyFields, picture))}>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <SignedSheet sign="LCS Print Shop" accent="yellow" intro={sheet.intro} status={sheet.status}>
          <div className="grid gap-6">
            {error && error.field === null && <ErrorBanner title={error.message} body="Your changes are still here, so you can try again." />}

            <FormField id="event-title" label="Title" required error={errors.title?.message}>
              {(input) => <input {...input} {...register('title')} className={FIELD_INPUT} placeholder="What is it called?" />}
            </FormField>

            <EventWhenFields register={register} errors={errors} defaultValues={defaultValues} unreadableTime={unreadableTime} />

            <EventPlaceFields
              register={register}
              errors={errors}
              format={values.format}
              oldLocation={defaultValues.buildingCode === '' ? defaultValues.location : ''}
              onFormatChange={(next) => setValue('format', next, { shouldDirty: true })}
            />

            <DescriptionField register={register} setValue={setValue} description={values.description} />

            <EventExpectFields register={register} errors={errors} />

            <EventLinkFields
              kind={kind}
              register={register}
              errors={errors}
              shownSlug={shownSlug}
              slugConflict={error?.field === 'slug' ? error.message : null}
            />

            <EventColourFields
              register={register}
              setValue={setValue}
              errors={errors}
              primaryColour={values.primaryColour}
              secondaryColour={values.secondaryColour}
            />

            <PictureField
              id="event-picture"
              label="Cover picture"
              currentUrl={pictureUrl}
              shownUrl={shownPicture}
              value={picture}
              onChange={setPicture}
            />
          </div>
        </SignedSheet>

        {/* Stays in view beside a long form on a computer, so the ticket can be watched while typing. */}
        <div className="lg:sticky lg:top-6">
          <TicketPrinter
            face={ticket.face}
            status={ticket.status}
            stamp={whenStamped && { text: sheet.stamp, onStamped: whenStamped }}
          />
        </div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-3 sm:flex sm:justify-end">
        <ButtonLink to={PATHS.events} variant="quiet" size="small">
          Cancel
        </ButtonLink>
        <Button type="submit" variant="primary" size="small" disabled={busy || !hasChanges}>
          {busy ? sheet.pendingLabel : sheet.submitLabel}
        </Button>
      </div>

      {leave.state === 'blocked' && (
        <ConfirmDialog
          kind="leave"
          question="Leave without saving?"
          confirmLabel="Leave"
          pendingLabel="Leaving…"
          pending={false}
          error={null}
          onConfirm={() => leave.proceed()}
          onCancel={() => leave.reset()}
        />
      )}
    </form>
  );
}
