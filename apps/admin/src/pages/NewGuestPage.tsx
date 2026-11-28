/** Adding a guest speaker. Once they are saved it goes back to Guests, which says who was saved. */
import { useNavigate } from 'react-router';
import { GuestForm } from '../components/guests/GuestForm';
import { FormPageHeading } from '../components/ui/FormPageHeading';
import { useCreateGuest } from '../hooks/useGuests';
import { EMPTY_GUEST_FORM, toGuestFields } from '../lib/form/guest-form';
import { messageFor } from '../lib/server/errors';
import { savedNotice } from '../lib/ui/saved-notice';
import { PATHS } from '../paths';

export function NewGuestPage() {
  const navigate = useNavigate();
  const create = useCreateGuest();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <FormPageHeading title="Add guest" back={{ to: PATHS.guests, section: 'Guests' }} />
      <div className="mt-8">
        <GuestForm
          defaultValues={EMPTY_GUEST_FORM}
          pictureUrl={null}
          submitLabel="Add guest"
          saving={create.isPending}
          error={create.isError ? messageFor(create.error) : null}
          onSave={(values, _changed, picture) => {
            const fields = toGuestFields(values);
            create.mutate(
              { fields, picture, eventIds: values.eventIds },
              { onSuccess: () => navigate(PATHS.guests, { state: savedNotice(fields.name) }) },
            );
          }}
        />
      </div>
    </main>
  );
}
