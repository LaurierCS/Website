/**
 * One photo on its own: set its focus point, description, event, guests and team setting, and save them
 * together; or delete it, which goes back to Photos.
 */
import { RotateCw, Trash } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PhotoForm } from '../components/photos/PhotoForm';
import { Button } from '../components/ui/Button';
import { ButtonLink } from '../components/ui/ButtonLink';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { FormPageHeading } from '../components/ui/FormPageHeading';
import { StateBlock } from '../components/ui/StateBlock';
import { choicesFrom } from '../hooks/choices';
import { useEvents } from '../hooks/useEvents';
import { useGuests, useSpeakersAt } from '../hooks/useGuests';
import { useDeletePhotos, usePhoto, useSavePhoto } from '../hooks/usePhotos';
import { messageFor } from '../lib/server/errors';
import { PATHS } from '../paths';
import { photoName, type Photo } from '../types/photo';

export function EditPhotoPage() {
  // The route is `/photos/:id`, so the id is always there.
  const { id = '' } = useParams();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <FormPageHeading title="Edit photo" back={{ to: PATHS.photos, section: 'Photos' }} />
      <div className="mt-8">
        <PhotoToEdit id={id} />
      </div>
    </main>
  );
}

/** The form once the photo has loaded, or why there isn't one: still loading, failed, or no such photo. */
function PhotoToEdit({ id }: { id: string }) {
  const photo = usePhoto(id);

  switch (photo.status) {
    case 'pending':
      return (
        <div role="status" aria-label="Loading the photo" className="h-96 animate-pulse rounded-card bg-card motion-reduce:animate-none" />
      );
    case 'error':
      return (
        <StateBlock
          tone="failed"
          mascot="doug"
          title={messageFor(photo.error)}
          body="Check your connection, then try again. Nothing was changed."
          action={
            <Button
              variant="primary"
              size="small"
              icon={<RotateCw aria-hidden="true" className="size-4" />}
              onClick={() => void photo.refetch()}
            >
              Try again
            </Button>
          }
        />
      );
    case 'success':
      return photo.data ? (
        <EditForm photo={photo.data} />
      ) : (
        <StateBlock
          tone="calm"
          mascot="coco"
          title="There's no photo at this address."
          body="It may have been deleted."
          action={
            <ButtonLink to={PATHS.photos} variant="quiet" size="small">
              See all the photos
            </ButtonLink>
          }
        />
      );
  }
}

function EditForm({ photo }: { photo: Photo }) {
  const navigate = useNavigate();
  const save = useSavePhoto(photo);
  const deletion = useDeletePhotos();
  const events = useEvents();
  const guests = useGuests();
  const speakersAt = useSpeakersAt();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="grid gap-8">
      <PhotoForm
        photo={photo}
        events={choicesFrom(events)}
        guests={choicesFrom(guests)}
        speakersAt={speakersAt}
        saving={save.isPending}
        error={save.isError ? messageFor(save.error) : null}
        saved={save.isSuccess}
        onEdit={() => {
          // Only a finished save is cleared; one still going keeps saying "Saving…".
          if (save.isSuccess || save.isError) save.reset();
        }}
        onSave={(edits) => save.mutate(edits)}
      />
      <div>
        <Button
          variant="danger-quiet"
          size="small"
          icon={<Trash aria-hidden="true" className="size-4" />}
          onClick={() => setConfirming(true)}
        >
          Delete photo
        </Button>
      </div>
      {confirming && (
        <ConfirmDialog
          kind="delete"
          question={`Delete ${photoName(photo)}?`}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          pending={deletion.isPending}
          error={deletion.isError ? messageFor(deletion.error) : null}
          onConfirm={() => deletion.mutate([photo], { onSuccess: () => navigate(PATHS.photos) })}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  );
}
