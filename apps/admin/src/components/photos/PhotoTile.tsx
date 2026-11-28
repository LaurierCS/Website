/**
 * One photo on the wall, at its own shape. Its corners say what it's tagged with (the guests in it, the team
 * credits) and whether it still needs a description; pointing at it shows the description. On a phone the photos
 * are small, so the faces make way and a missing description shows as an orange dot.
 */
import type { Guest } from '../../types/guest';
import { guestIdsOf, photoName, type Photo } from '../../types/photo';
import { Tag } from '../ui/Tag';

// The most faces shown on a photo; more guests are counted instead.
const MOST_FACES = 2;

type PhotoTileProps = {
  photo: Photo;
  /** The guests by id, for the faces in the corner. */
  guests: ReadonlyMap<string, Guest>;
  /** The wall's row height, a CSS length; the photo starts this tall and grows with its row. */
  rowHeight: string;
};

export function PhotoTile({ photo, guests, rowHeight }: PhotoTileProps) {
  const ratio = photo.width / photo.height;
  const name = photoName(photo);
  const guestIds = guestIdsOf(photo);
  const faces = guestIds.slice(0, MOST_FACES).map((id) => guests.get(id));
  const moreGuests = guestIds.length - faces.length;

  return (
    // Each photo grows from its shape at the row height, so a row fills the width without cropping anyone.
    <li style={{ flexGrow: ratio, flexBasis: `calc(${rowHeight} * ${ratio})` }} className="group/tile relative">
      <div className="overflow-hidden rounded-field bg-slate max-sm:rounded-md">
        <img
          src={photo.url}
          alt={name}
          width={photo.width}
          height={photo.height}
          loading="lazy"
          className="block h-auto w-full"
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-1.5 flex items-center gap-1.5 sm:top-2.5 sm:right-2.5"
      >
        {photo.isTeamPhoto && <Tag tone="info">Team</Tag>}
        {faces.map((guest, index) => (
          <Face key={guestIds[index]} guest={guest} />
        ))}
        {moreGuests > 0 && (
          <span className="hidden size-7 place-items-center rounded-full bg-ink font-display text-xs font-bold sm:grid">
            {`+${moreGuests}`}
          </span>
        )}
      </div>
      {photo.description === null && (
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-ink/85 px-2.5 py-1 font-display text-xs font-bold text-orange max-sm:bottom-1.5 max-sm:left-1.5 max-sm:size-3 max-sm:bg-orange max-sm:p-0 max-sm:ring-2 max-sm:ring-ink">
          <span className="max-sm:sr-only">No description yet</span>
        </span>
      )}
      {photo.description !== null && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate rounded-b-field bg-ink/80 px-3 py-2 font-display text-sm font-bold opacity-0 transition-opacity duration-(--dur-fast) group-hover/tile:opacity-100 max-sm:hidden">
          {photo.description}
        </span>
      )}
    </li>
  );
}

/** A guest's face in a photo's corner, or their initial when they have no headshot. Too small to show on a phone. */
function Face({ guest }: { guest: Guest | undefined }) {
  if (guest?.pictureUrl) {
    return (
      <img
        src={guest.pictureUrl}
        alt=""
        className="hidden size-7 rounded-full border-2 border-white object-cover sm:block"
      />
    );
  }
  return (
    <span className="hidden size-7 place-items-center rounded-full border-2 border-white bg-pink font-display text-xs font-bold text-ink sm:grid">
      {guest?.name.charAt(0) ?? '?'}
    </span>
  );
}
