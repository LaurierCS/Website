/**
 * Editing a guest speaker. It loads them and the events they speak at from the URL's id, then saves only what the
 * exec changed and goes back to Guests, which says who was saved. Beside the form is how many photos they're in,
 * and deleting them says which events and photos they come off.
 */
import { RotateCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { deleteDetail } from '../components/guests/guest-words';
import { GuestForm } from '../components/guests/GuestForm';
import { GuestPhotosCard } from '../components/guests/GuestPhotosCard';
import { Button } from '../components/ui/Button';
import { ButtonLink } from '../components/ui/ButtonLink';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormPageHeading } from '../components/ui/FormPageHeading';
import { StateBlock } from '../components/ui/StateBlock';
import { useDeleteGuest, useGuest, useGuestUses, useUpdateGuest } from '../hooks/useGuests';
import { changedGuestFields, guestFormValuesFor } from '../lib/form/guest-form';
import { messageFor } from '../lib/server/errors';
import { savedNotice } from '../lib/ui/saved-notice';
import { PATHS } from '../paths';
import type { Guest, GuestUses } from '../types/guest';

export function EditGuestPage() {
  // The route is `/guests/:id`, so the id is always there.
  const { id = '' } = useParams();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <FormPageHeading title="Edit guest" back={{ to: PATHS.guests, section: 'Guests' }} />
      <div className="mt-8">
        <GuestToEdit id={id} />
      </div>
    </main>
  );
}

/**
 * The form once the guest and where they show up have both loaded, or why there isn't one: still loading, failed,
 * or no such guest.
 */
function GuestToEdit({ id }: { id: string }) {
  const guest = useGuest(id);
  const uses = useGuestUses(id);
  const retry = () => void Promise.all([guest.refetch(), uses.refetch()]);

  if (guest.status === 'pending') return <FormSkeleton />;
  if (guest.status === 'error') return <LoadFailed error={guest.error} onRetry={retry} />;
  if (!guest.data) {
    return (
      <StateBlock
        tone="calm"
        mascot="coco"
        title="There's no guest at this address."
        body="They may have been deleted from the guest book."
        action={
          <ButtonLink to={PATHS.guests} variant="quiet" size="small">
            Open the guest book
          </ButtonLink>
        }
      />
    );
  }
  if (uses.status === 'error') return <LoadFailed error={uses.error} onRetry={retry} />;
  if (uses.status === 'pending') return <FormSkeleton />;
  return <EditForm guest={guest.data} uses={uses.data} />;
}

function LoadFailed({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <StateBlock
      tone="failed"
      mascot="doug"
      title={messageFor(error)}
      body="Check your connection, then try again. Nothing was changed."
      action={
        <Button variant="primary" size="small" icon={<RotateCw aria-hidden="true" className="size-4" />} onClick={onRetry}>
          Try again
        </Button>
      }
    />
  );
}

function FormSkeleton() {
  return (
    <div role="status" aria-label="Loading the guest" className="h-96 animate-pulse rounded-card bg-card motion-reduce:animate-none" />
  );
}

function EditForm({ guest, uses }: { guest: Guest; uses: GuestUses }) {
  const navigate = useNavigate();
  const update = useUpdateGuest(guest);

  return (
    <GuestForm
      defaultValues={guestFormValuesFor(guest, uses.events.map((event) => event.id))}
      pictureUrl={guest.pictureUrl}
      submitLabel="Save guest"
      saving={update.isPending}
      error={update.isError ? messageFor(update.error) : null}
      onSave={(values, changed, picture) =>
        update.mutate(
          { changes: changedGuestFields(values, changed), picture, eventIds: values.eventIds },
          { onSuccess: () => navigate(PATHS.guests, { state: savedNotice(values.name.trim()) }) },
        )
      }
      aside={<GuestAside guest={guest} uses={uses} />}
    />
  );
}

/** How many photos the guest is in, and deleting them, which names what they come off. */
function GuestAside({ guest, uses }: { guest: Guest; uses: GuestUses }) {
  const navigate = useNavigate();
  const deletion = useDeleteGuest();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <GuestPhotosCard guestId={guest.id} photos={uses.photos} />
      <Button
        variant="danger-quiet"
        size="small"
        className="w-fit"
        icon={<Trash2 aria-hidden="true" className="size-4" />}
        onClick={() => setConfirming(true)}
      >
        Delete guest
      </Button>
      {confirming && (
        <ConfirmDialog
          kind="delete"
          question={`Delete ${guest.name}?`}
          detail={deleteDetail(uses.events.length, uses.photos)}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          pending={deletion.isPending}
          error={deletion.isError ? messageFor(deletion.error) : null}
          onConfirm={() =>
            // Deleting refreshes this guest's own query, which unmounts the page before a `mutate` callback would
            // run, so this waits on the promise instead. A failure shows in the dialog from the mutation's state.
            void deletion.mutateAsync(guest).then(
              () => navigate(PATHS.guests, { replace: true }),
              () => undefined,
            )
          }
          onCancel={() => {
            setConfirming(false);
            deletion.reset();
          }}
        />
      )}
    </>
  );
}
