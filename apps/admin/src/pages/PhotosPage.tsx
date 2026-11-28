/**
 * The Photos section: every photo in the library on one wall, whatever it's used for. The tabs lay the same photos
 * out by event, as the team credits, or by speaker, and each group can be put in order by dragging. The size switch
 * trades more photos for bigger ones; selecting photos brings up the bulk bar at the bottom of the screen. It links
 * to uploading more.
 */
import { RotateCw, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { DOODLES } from '../assets/brand';
import { BulkBar } from '../components/photos/BulkBar';
import { PhotoGroups } from '../components/photos/PhotoGroups';
import { viewFrom, type PhotoView } from '../components/photos/photo-views';
import { SizeSwitch } from '../components/photos/SizeSwitch';
import { ViewTabs } from '../components/photos/ViewTabs';
import { wallGroups } from '../components/photos/wall-groups';
import type { WallSize } from '../components/photos/wall-sizes';
import { Button } from '../components/ui/Button';
import { ButtonLink } from '../components/ui/ButtonLink';
import { ScrapbookWord } from '../components/ui/ScrapbookWord';
import { StateBlock } from '../components/ui/StateBlock';
import { useEvents } from '../hooks/useEvents';
import { useGuests, useSpeakersAt } from '../hooks/useGuests';
import { usePhotos } from '../hooks/usePhotos';
import { messageFor } from '../lib/server/errors';
import { rangeBetween } from '../lib/ui/selection';
import { PATHS } from '../paths';
import type { Photo } from '../types/photo';

// What each view says when the library has photos but none belong in it yet.
const NOTHING_IN_VIEW: Readonly<Record<Exclude<PhotoView, 'events'>, { title: string; body: string }>> = {
  team: {
    title: 'No team photos yet.',
    body: 'Turn on Team credits on a photo, or for a whole upload, and it shows up here to put in order.',
  },
  speakers: {
    title: 'No speakers tagged yet.',
    body: 'Tag a speaker on a photo, or for a whole upload, and their photos show up here to put in order.',
  },
};

export function PhotosPage() {
  const [params] = useSearchParams();
  const view = viewFrom(params.get('view'));
  const [size, setSize] = useState<WallSize>('medium');

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <h1>
            <ScrapbookWord word="Photos" className="text-hero" />
          </h1>
          <img src={DOODLES.asterisk} alt="" className="hidden h-10 w-auto sm:block" />
        </div>
        <UploadPhotosLink />
      </div>
      <div className="mt-6">
        <ViewTabs view={view} />
      </div>
      <div className="mt-8">
        {/* A fresh wall for each view, so a selection or an order in progress doesn't carry over; the size does. */}
        <Library key={view} view={view} size={size} onSizeChange={setSize} />
      </div>
    </main>
  );
}

type LibraryProps = { view: PhotoView; size: WallSize; onSizeChange: (size: WallSize) => void };

/** The photos as `view` lays them out, or why they aren't shown: still loading, failed, or none yet. */
function Library({ view, size, onSizeChange }: LibraryProps) {
  const photos = usePhotos();
  // The events name the groups, and the guests name the speakers and put faces on the photos.
  const events = useEvents();
  const guests = useGuests();
  const speakersAt = useSpeakersAt();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  // The last photo pressed without shift, where a shift-press starts its run.
  const anchor = useRef<string | null>(null);
  const guestsNeeded = view === 'speakers';
  const { hash } = useLocation();
  const ready =
    photos.status === 'success' && events.status === 'success' && (!guestsNeeded || guests.status === 'success');

  // A link straight to one group (from a guest's page, say) scrolls to it once the wall is drawn.
  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [ready, hash]);

  if (photos.status === 'error' || events.status === 'error' || (guestsNeeded && guests.status === 'error')) {
    const error = photos.status === 'error' ? photos.error : events.status === 'error' ? events.error : guests.error;
    return (
      <StateBlock
        tone="failed"
        mascot="doug"
        title={messageFor(error)}
        body="Check your connection, then try again. Nothing was changed."
        action={
          <Button
            variant="primary"
            size="small"
            icon={<RotateCw aria-hidden="true" className="size-4" />}
            onClick={() => void Promise.all([photos.refetch(), events.refetch(), guests.refetch()])}
          >
            Try again
          </Button>
        }
      />
    );
  }
  if (photos.status === 'pending' || events.status === 'pending' || (guestsNeeded && guests.status === 'pending')) {
    return <LibrarySkeleton />;
  }
  if (photos.data.length === 0) {
    return (
      <StateBlock
        tone="calm"
        mascot="krill"
        title="No photos yet."
        body="Upload the first ones and they'll show up here, by event."
        action={<UploadPhotosLink />}
      />
    );
  }
  // Faces on the photos are decoration; until the guests load (or if they can't), a face shows as "?".
  const guestList = guests.data ?? [];
  const groups = wallGroups(view, photos.data, events.data, guestList);
  if (groups.length === 0 && view !== 'events') {
    return <StateBlock tone="calm" mascot="coco" {...NOTHING_IN_VIEW[view]} action={<UploadPhotosLink />} />;
  }
  const guestsById = new Map(guestList.map((guest) => [guest.id, guest]));
  const undescribed = photos.data.filter((photo) => photo.description === null).length;
  const summary = [
    `${photos.data.length} ${photos.data.length === 1 ? 'photo' : 'photos'}`,
    undescribed > 0 ? `${undescribed} without a description` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  // Worked out from the photos each time, so a photo that's been deleted drops out of the selection by itself.
  const selectedPhotos = photos.data.filter((photo) => selected.has(photo.id));
  // The photos in the order they're shown, for shift-press runs.
  const shown = groups.flatMap((group) => group.photos.map((photo) => photo.id));

  const toggle = (photo: Photo, run: boolean) => {
    if (run && anchor.current !== null) {
      const ids = rangeBetween(shown, anchor.current, photo.id);
      setSelected((current) => new Set([...current, ...ids]));
      return;
    }
    anchor.current = photo.id;
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(photo.id)) next.delete(photo.id);
      else next.add(photo.id);
      return next;
    });
  };
  const selectAll = (group: readonly Photo[]) =>
    setSelected((current) => new Set([...current, ...group.map((photo) => photo.id)]));

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="font-display text-xs font-bold tracking-widest text-text-2 uppercase">{summary}</p>
        <SizeSwitch size={size} onChange={onSizeChange} />
      </div>
      <PhotoGroups
        groups={groups}
        guests={guestsById}
        size={size}
        selected={selected}
        onToggle={toggle}
        onSelectAll={selectAll}
      />
      {/* At the bottom of the screen, in reach of a thumb, while the wall scrolls behind it. */}
      {selectedPhotos.length > 0 && (
        <div className="sticky bottom-4 z-10">
          <BulkBar
            photos={selectedPhotos}
            events={events.data}
            speakers={speakersAt(selectedPhotos.map((photo) => photo.eventId))}
            onClear={() => setSelected(new Set())}
          />
        </div>
      )}
    </div>
  );
}

// Made-up shapes for the loading wall: wide, square and tall, the way a real batch of photos comes.
const SKELETON_SHAPES = [1.78, 1, 1.33, 0.67, 2.1, 1.5, 0.75, 1.33, 1.78] as const;

/** Grey photo shapes in rows like the wall's, shown while the library loads. */
function LibrarySkeleton() {
  return (
    <ul
      role="status"
      aria-label="Loading the photos"
      aria-busy="true"
      className="flex flex-wrap gap-2 after:grow-999 after:content-['']"
    >
      {SKELETON_SHAPES.map((ratio, index) => (
        <li
          key={index}
          style={{ flexGrow: ratio, flexBasis: `calc(var(--photo-row-medium) * ${ratio})`, aspectRatio: ratio }}
          className="animate-pulse rounded-field bg-slate motion-reduce:animate-none"
        />
      ))}
    </ul>
  );
}

function UploadPhotosLink() {
  return (
    <ButtonLink to={PATHS.uploadPhotos} variant="primary" size="small" icon={<Upload aria-hidden="true" className="size-4" />}>
      Upload photos
    </ButtonLink>
  );
}
