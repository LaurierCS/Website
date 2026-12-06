/**
 * "Use a Google Form instead": for an event that needs more than a name at the door (a sign-up form, a waiver),
 * people who enter the code are sent to the form rather than checked in here. The row opens a sheet to paste the
 * form's link, change it, or stop using it.
 */
import { ChevronRight, Link2 } from 'lucide-react';
import { type FormEvent, useId, useState } from 'react';
import { useSetCheckinFormUrl } from '../../hooks/useCheckin';
import { messageFor } from '../../lib/server/errors';
import { CheckinFormUrlSchema } from '../../types/attendance';
import { Button } from '../ui/Button';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { Sheet } from '../ui/Sheet';

type CheckinFormLinkProps = {
  eventId: string;
  formUrl: string | null;
};

export function CheckinFormLink({ eventId, formUrl }: CheckinFormLinkProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 w-full items-center gap-3 rounded-field bg-well px-4 py-2.5 text-left font-display text-base font-bold transition-colors duration-150 hover:bg-card"
      >
        <Link2 aria-hidden="true" className="size-4 shrink-0 text-muted" />
        {formUrl === null ? (
          'Use a Google Form instead'
        ) : (
          <span className="min-w-0 truncate">
            Sending people to a Google Form <span className="font-sans text-sm font-normal text-muted">{formUrl}</span>
          </span>
        )}
        <ChevronRight aria-hidden="true" className="ml-auto size-4 shrink-0 text-muted" />
      </button>
      {open && <FormLinkSheet eventId={eventId} formUrl={formUrl} onClose={() => setOpen(false)} />}
    </>
  );
}

function FormLinkSheet({ eventId, formUrl, onClose }: CheckinFormLinkProps & { onClose: () => void }) {
  const fieldId = useId();
  const [text, setText] = useState(formUrl ?? '');
  const [invalid, setInvalid] = useState<string | null>(null);
  const save = useSetCheckinFormUrl(eventId);

  function submit(event: FormEvent) {
    event.preventDefault();
    const url = CheckinFormUrlSchema.safeParse(text);
    if (!url.success) {
      setInvalid(url.error.issues[0]?.message ?? null);
      return;
    }
    save.mutate(url.data, { onSuccess: onClose });
  }

  return (
    <Sheet kicker="Check-in" title="Use a Google Form" closeLabel="Cancel" onClose={onClose}>
      <form noValidate onSubmit={submit} className="grid gap-4">
        <FormField
          id={fieldId}
          label="Google Form link"
          required
          hint="After entering the code, people go to this form instead of being checked in here."
          error={invalid ?? undefined}
        >
          {(input) => (
            <input
              {...input}
              type="url"
              value={text}
              placeholder="https://forms.gle/…"
              onChange={(event) => {
                setText(event.target.value);
                setInvalid(null);
              }}
              className={FIELD_INPUT}
            />
          )}
        </FormField>
        {save.isError && (
          <p role="alert" className="font-medium text-danger-soft">
            {messageFor(save.error)}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="primary" size="small" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save link'}
          </Button>
          {formUrl !== null && (
            <Button
              variant="quiet"
              size="small"
              disabled={save.isPending}
              onClick={() => save.mutate(null, { onSuccess: onClose })}
            >
              Check people in here instead
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
