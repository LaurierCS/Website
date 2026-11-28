/**
 * Uploading photos into the library: choose what every photo in the batch gets (an event, a guest, the team
 * credits), pick the files, and watch them save one by one. Each photo is shrunk in the browser first, so a batch
 * from a phone uploads quickly.
 */
import { ImagePlus } from 'lucide-react';
import { useState } from 'react';
import { BatchDefaultsFields } from '../components/photos/BatchDefaultsFields';
import { UploadList } from '../components/photos/UploadList';
import { ButtonLink } from '../components/ui/ButtonLink';
import { FormPageHeading } from '../components/ui/FormPageHeading';
import { choicesFrom } from '../hooks/choices';
import { useEvents } from '../hooks/useEvents';
import { useSpeakersAt } from '../hooks/useGuests';
import { useUploadBatch } from '../hooks/usePhotos';
import { ACCEPTED_IMAGE_TYPES, IMAGE_TYPE_NAMES } from '../lib/ui/images';
import { PATHS } from '../paths';
import { NO_DEFAULTS, type BatchDefaults } from '../types/photo';

export function UploadPhotosPage() {
  const [defaults, setDefaults] = useState<BatchDefaults>(NO_DEFAULTS);
  const batch = useUploadBatch();
  const events = useEvents();
  const speakersAt = useSpeakersAt();
  const finished = batch.items.length > 0 && !batch.busy;

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-8">
      <FormPageHeading title="Upload photos" back={{ to: PATHS.photos, section: 'Photos' }} />
      <BatchDefaultsFields
        defaults={defaults}
        events={choicesFrom(events)}
        speakers={speakersAt([defaults.eventId])}
        onChange={setDefaults}
      />
      <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line bg-deep p-6 text-center hover:border-yellow has-focus-visible:border-yellow has-disabled:cursor-wait has-disabled:opacity-60">
        <ImagePlus aria-hidden="true" className="size-8 text-yellow" />
        <span className="font-display text-xl font-bold">{batch.busy ? 'Uploading…' : 'Choose photos'}</span>
        <span className="text-sm text-text-2">{`${IMAGE_TYPE_NAMES}, as many as you like. Big photos are shrunk first.`}</span>
        <input
          type="file"
          multiple
          accept={ACCEPTED_IMAGE_TYPES}
          disabled={batch.busy}
          className="sr-only"
          onChange={(change) => {
            const chosen = [...(change.target.files ?? [])];
            // Cleared so choosing the same files again still counts as a change.
            change.target.value = '';
            if (chosen.length > 0) batch.start(chosen, defaults);
          }}
        />
      </label>
      {batch.items.length > 0 && (
        <UploadList items={batch.items} onRetry={batch.busy ? null : () => batch.retryFailed(defaults)} />
      )}
      {finished && (
        <div>
          <ButtonLink to={PATHS.photos} variant="primary" size="small">
            See them in Photos
          </ButtonLink>
        </div>
      )}
    </main>
  );
}

