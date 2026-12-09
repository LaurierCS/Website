/**
 * The room poster card on the Home page: the poster on the clubhouse wall in the site's call window. A chosen
 * picture is cropped to the wall's 4:5 frame, then put up straight away, like the rest of the page; "Use the
 * default" puts the site's own poster back.
 */
import { useSetRoomPoster } from '../../hooks/useHomeSettings';
import { messageFor } from '../../lib/server/errors';
import type { HomeSettings } from '../../types/home-settings';
import { PictureField } from '../ui/PictureField';

const KEEP = { kind: 'keep' } as const;

type RoomPosterCardProps = { settings: Pick<HomeSettings, 'roomPosterPath' | 'roomPosterUrl'> };

export function RoomPosterCard({ settings }: RoomPosterCardProps) {
  const save = useSetRoomPoster();
  const { roomPosterPath: currentPath, roomPosterUrl: currentUrl } = settings;

  return (
    <section aria-labelledby="poster-title" className="grid content-start gap-5 rounded-card bg-slate px-5 py-5 sm:px-7 sm:py-6.5">
      <div className="grid gap-1">
        <h2 id="poster-title" className="text-2xl font-extrabold">
          Room poster
        </h2>
        <p className="text-sm text-text-2">
          The poster on the clubhouse wall in the call window, cropped to 4:5 like a portrait post.{' '}
          {currentUrl ? 'This one is up now.' : "None chosen, so the site shows its own."}
        </p>
      </div>

      <PictureField
        id="room-poster"
        label="Poster"
        shape="poster"
        currentUrl={currentUrl}
        shownUrl={currentUrl}
        // Nothing waits for a save button here: a change is applied the moment it is made.
        value={KEEP}
        removeLabel="Use the default"
        onChange={(change) => {
          if (change.kind === 'replace') save.mutate({ image: change.image, currentPath });
          if (change.kind === 'remove') save.mutate({ image: null, currentPath });
        }}
      />

      {save.isPending && (
        <p role="status" className="text-sm text-text-2">
          Putting it up…
        </p>
      )}
      {save.isError && (
        <p role="alert" className="text-sm font-medium text-danger-soft">
          {messageFor(save.error)}
        </p>
      )}
    </section>
  );
}
