/**
 * Adding someone to the door list by hand, for whoever can't scan or type the code (a dead phone, a guest). It
 * asks for their Laurier username rather than a whole email, so the address is always a real Laurier one, and
 * records which exec added them.
 */
import { type FormEvent, useId, useState } from 'react';
import { useCurrentAdmin } from '../../context/AuthContext';
import { useAddAttendee } from '../../hooks/useAttendance';
import { ConflictError, messageFor } from '../../lib/server/errors';
import { AttendeeFieldsSchema, LAURIER_DOMAINS, type LaurierDomain } from '../../types/attendance';
import { Button } from '../ui/Button';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { Sheet } from '../ui/Sheet';

const FIELDS = ['firstName', 'lastName', 'username'] as const;
type Field = (typeof FIELDS)[number];
type FieldErrors = Readonly<Partial<Record<Field, string>>>;

type AddAttendeeSheetProps = { eventId: string; onClose: () => void };

export function AddAttendeeSheet({ eventId, onClose }: AddAttendeeSheetProps) {
  const { account } = useCurrentAdmin();
  const add = useAddAttendee(eventId, account.name);
  const id = useId();
  const [values, setValues] = useState({ firstName: '', lastName: '', username: '' });
  const [domain, setDomain] = useState<LaurierDomain>(LAURIER_DOMAINS[0]);
  const [errors, setErrors] = useState<FieldErrors>({});

  const conflict = add.error instanceof ConflictError ? add.error.message : null;

  function change(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (field === 'username') add.reset();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const fields = AttendeeFieldsSchema.safeParse({ ...values, domain });
    if (!fields.success) {
      const found: Partial<Record<Field, string>> = {};
      for (const issue of fields.error.issues) {
        const field = FIELDS.find((known) => known === issue.path[0]);
        if (field && !found[field]) found[field] = issue.message;
      }
      setErrors(found);
      return;
    }
    add.mutate(fields.data, { onSuccess: onClose });
  }

  const text = (field: Exclude<Field, 'username'>, label: string) => (
    <FormField id={`${id}-${field}`} label={label} required error={errors[field]}>
      {(input) => (
        <input
          {...input}
          value={values[field]}
          autoComplete="off"
          onChange={(event) => change(field, event.target.value)}
          className={FIELD_INPUT}
        />
      )}
    </FormField>
  );

  return (
    <Sheet kicker="Door list" title="Add someone" closeLabel="Cancel" onClose={onClose}>
      <form noValidate onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {text('firstName', 'First name')}
          {text('lastName', 'Last name')}
        </div>
        <FormField id={`${id}-username`} label="Laurier username" required error={errors.username ?? conflict ?? undefined}>
          {(input) => (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <input
                {...input}
                value={values.username}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="smit1234"
                onChange={(event) => change('username', event.target.value)}
                className={FIELD_INPUT}
              />
              <select
                aria-label="Email domain"
                value={domain}
                onChange={(event) => {
                  const next = LAURIER_DOMAINS.find((known) => known === event.target.value);
                  if (next) setDomain(next);
                  setErrors((current) => ({ ...current, username: undefined }));
                }}
                className={`${FIELD_INPUT} w-auto`}
              >
                {LAURIER_DOMAINS.map((known) => (
                  <option key={known} value={known}>
                    @{known}
                  </option>
                ))}
              </select>
            </div>
          )}
        </FormField>
        {add.isError && conflict === null && (
          <p role="alert" className="font-medium text-danger-soft">
            {messageFor(add.error)}
          </p>
        )}
        <Button type="submit" variant="primary" size="small" disabled={add.isPending} className="sm:w-fit">
          {add.isPending ? 'Adding…' : 'Add to the list'}
        </Button>
      </form>
    </Sheet>
  );
}
