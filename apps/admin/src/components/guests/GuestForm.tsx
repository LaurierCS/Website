/**
 * The form for adding a guest and for editing one: name, role, company, link, the events they speak at and a
 * square headshot. It checks the fields with `GuestFormSchema`, shows problems under each field, and asks before
 * you leave with unsaved changes. Saving is the page's job (`onSave`). `aside` is what the edit page adds under
 * the headshot: the photos they're in, and deleting them.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useShownPicture } from '../../hooks/useShownPicture';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import {
  type ChangedGuestFields,
  type CheckedGuestForm,
  GuestFormSchema,
  type GuestFormValues,
} from '../../lib/form/guest-form';
import type { PictureChange } from '../../lib/ui/images';
import { PATHS } from '../../paths';
import { Button } from '../ui/Button';
import { ButtonLink } from '../ui/ButtonLink';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ErrorBanner } from '../ui/ErrorBanner';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { PictureField } from '../ui/PictureField';
import { CompanyField } from './CompanyField';
import { EventsField } from './EventsField';

type GuestFormProps = {
  defaultValues: GuestFormValues;
  /** Their headshot saved now, if any. */
  pictureUrl: string | null;
  /** The submit button's words, e.g. "Add guest" or "Save guest". */
  submitLabel: string;
  saving: boolean;
  /** Why the last save failed. */
  error: string | null;
  onSave: (values: CheckedGuestForm, changed: ChangedGuestFields, picture: PictureChange) => void;
  aside?: ReactNode;
};

export function GuestForm({ defaultValues, pictureUrl, submitLabel, saving, error, onSave, aside }: GuestFormProps) {
  const { register, handleSubmit, control, formState } = useForm({
    resolver: zodResolver(GuestFormSchema),
    defaultValues,
  });
  const { errors, isDirty, dirtyFields } = formState;
  // The headshot is a file, not text, so it lives beside the text fields rather than in React Hook Form.
  const [picture, setPicture] = useState<PictureChange>({ kind: 'keep' });
  const shownPicture = useShownPicture(pictureUrl, picture);
  const hasChanges = isDirty || picture.kind !== 'keep';
  const leave = useUnsavedChangesWarning(hasChanges);

  return (
    <form noValidate onSubmit={handleSubmit((values) => onSave(values, dirtyFields, picture))}>
      {/* On a phone: headshot, fields, then the extras. From a laptop up: fields on the left, the rest beside them. */}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-x-12">
        <div className="lg:col-start-2 lg:row-start-1">
          <PictureField
            id="guest-headshot"
            label="Headshot"
            shape="square"
            currentUrl={pictureUrl}
            shownUrl={shownPicture}
            value={picture}
            onChange={setPicture}
          />
        </div>
        <div className="grid gap-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {error && <ErrorBanner title={error} body="Your changes are still here, so you can try again." />}
          <FormField id="guest-name" label="Name" required error={errors.name?.message}>
            {(input) => (
              <input
                {...input}
                {...register('name')}
                autoComplete="off"
                className={FIELD_INPUT}
                placeholder="Stephanie Yee"
              />
            )}
          </FormField>
          <FormField id="guest-title" label="Role" hint="Their job title, as it goes under their name.">
            {(input) => (
              <input {...input} {...register('title')} className={FIELD_INPUT} placeholder="Senior Software Engineer" />
            )}
          </FormField>
          <Controller
            control={control}
            name="companyId"
            render={({ field }) => <CompanyField value={field.value} onChange={field.onChange} />}
          />
          <Controller
            control={control}
            name="eventIds"
            render={({ field }) => <EventsField value={field.value} onChange={field.onChange} />}
          />
          <FormField id="guest-link" label="LinkedIn or website" error={errors.linkUrl?.message}>
            {(input) => (
              <input
                {...input}
                {...register('linkUrl')}
                type="url"
                inputMode="url"
                className={FIELD_INPUT}
                placeholder="https://www.linkedin.com/in/…"
              />
            )}
          </FormField>
        </div>
        {aside && <div className="grid gap-6 lg:col-start-2 lg:row-start-2">{aside}</div>}
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:flex sm:justify-end">
        <ButtonLink to={PATHS.guests} variant="quiet" size="small">
          Cancel
        </ButtonLink>
        <Button type="submit" variant="primary" size="small" disabled={saving || !hasChanges}>
          {saving ? 'Saving…' : submitLabel}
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
