/**
 * One photo on the wall, at its own shape. Pressing it selects it (with shift, the run since the last one): a
 * yellow frame and a tick. Its corners say what it's tagged with (the guests in it, the team credits) and whether
 * it still needs a description; pointing at it shows the description and the way into editing it. On a phone the
 * photos are small, so the faces and the edit button make way: a photo is edited from the bar once it's selected,
 * a missing description shows as an orange dot, and the empty rings appear only once something is selected.
 */
import { Check, PenLine } from 'lucide-react';
import { generatePath, Link } from 'react-router';
import { PATHS } from '../../paths';
import type { Guest } from '../../types/guest';
import { guestIdsOf, photoName, type Photo } from '../../types/photo';
import { Tag } from '../ui/Tag';

// The most faces shown on a photo; more guests are counted instead.
const MOST_FACES = 2;

type PhotoTileProps = {
  photo: Photo;
  selected: boolean;
  /** True while any photo is selected, so every photo shows the ring it can be picked with. */
  selecting: boolean;
  /** The guests by id, for the faces in the corner. */
  guests: ReadonlyMap<string, Guest>;
  /** The wall's row height, a CSS length; the photo starts this tall and grows with its row. */
  rowHeight: string;
  /** `run` is true when shift was held, to select everything since the last photo pressed. */
  onToggle: (run: boolean) => void;
};

export function PhotoTile({ photo, selected, selecting, guests, rowHeight, onToggle }: PhotoTileProps) {
  const ratio = photo.width / photo.height;
  const name = photoName(photo);
  const guestIds = guestIdsOf(photo);
  const faces = guestIds.slice(0, MOST_FACES).map((id) => guests.get(id));
  const moreGuests = guestIds.length - faces.length;

  return (
    // Each photo grows from its shape at the row height, so a row fills the width without cropping anyone.
    <li style={{ flexGrow: ratio, flexBasis: `calc(${rowHeight} * ${ratio})` }} className="group/tile relative">
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`Select ${name}`}
        onClick={(click) => onToggle(click.shiftKey)}
        className="block w-full overflow-hidden rounded-field bg-slate transition-[translate,scale] duration-(--dur-fast) ease-(--ease-spring) hover:-translate-y-0.5 active:scale-97 aria-pressed:outline-4 aria-pressed:-outline-offset-4 aria-pressed:outline-yellow max-sm:rounded-md max-sm:aria-pressed:outline-3 max-sm:aria-pressed:-outline-offset-3 motion-reduce:transition-none"
      >
        <img
          src={photo.url}
          alt=""
          width={photo.width}
          height={photo.height}
          loading="lazy"
          className="block h-auto w-full"
        />
        <span
          aria-hidden="true"
          className={`absolute top-1.5 left-1.5 size-6 place-items-center rounded-full border-2 transition-[scale,background-color] duration-(--dur-fast) ease-(--ease-spring) sm:top-2.5 sm:left-2.5 sm:grid sm:size-7 motion-reduce:transition-none ${
            selected ? 'scale-110 border-yellow bg-yellow text-ink' : 'border-white bg-ink/40'
          } ${selecting ? 'grid' : 'hidden'}`}
        >
          {selected && <Check className="size-4" strokeWidth={3} />}
        </span>
      </button>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-1.5 flex items-center gap-1.5 sm:top-2.5 sm:right-2.5"
      >
        {photo.isTeamPhoto && <Tag tone="info">Team</Tag>}
        {photo.onEventPage && <Tag tone="highlight">On page</Tag>}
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
        <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate rounded-b-field bg-ink/80 py-2 pr-16 pl-3 font-display text-sm font-bold opacity-0 transition-opacity duration-(--dur-fast) group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 max-sm:hidden">
          {photo.description}
        </span>
      )}
      <Link
        to={generatePath(PATHS.editPhoto, { id: photo.id })}
        aria-label={`Edit ${name}`}
        className="absolute right-2.5 bottom-2.5 hidden size-11 place-items-center rounded-full bg-yellow text-ink opacity-0 shadow-(--shadow-cutout) transition-[opacity,scale] duration-(--dur-fast) group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 active:scale-97 sm:grid motion-reduce:transition-none"
      >
        <PenLine aria-hidden="true" className="size-5" />
      </Link>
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
