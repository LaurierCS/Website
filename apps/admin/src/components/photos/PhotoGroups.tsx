/**
 * The photo wall: every photo at its own shape, in rows that fill the width, in the groups the view asks for (by
 * event, the team credits, or by speaker). Each group's label takes the next accent in turn, like the departments
 * on Team. `size` sets the row height.
 */
import { accentAt } from '../../lib/ui/accents';
import type { Guest } from '../../types/guest';
import { ACCENT_FILLS } from '../ui/accent-styles';
import { groupAnchor } from './photo-views';
import { PhotoTile } from './PhotoTile';
import type { WallGroup } from './wall-groups';
import { WALL_ROW_HEIGHTS, type WallSize } from './wall-sizes';

type PhotoGroupsProps = {
  groups: readonly WallGroup[];
  /** The guests by id, for the faces on each photo. */
  guests: ReadonlyMap<string, Guest>;
  size: WallSize;
};

export function PhotoGroups({ groups, guests, size }: PhotoGroupsProps) {
  const rowHeight = WALL_ROW_HEIGHTS[size];

  return (
    <div className="grid gap-12">
      {groups.map((group, index) => (
        <section key={group.key} id={groupAnchor(group.key)} aria-label={group.title} className="scroll-mt-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2
              className={`rounded-tag px-3 py-1 font-display text-lg font-extrabold shadow-(--shadow-cutout) ${ACCENT_FILLS[accentAt(index)]}`}
            >
              {group.title}
            </h2>
            <p className="font-display text-xs font-bold tracking-widest text-text-2 uppercase">
              {[group.detail, photoCount(group.photos.length)].filter(Boolean).join(' · ')}
            </p>
            <span aria-hidden="true" className="h-px min-w-8 flex-1 bg-line" />
          </div>
          <div className="mt-4">
            {/* The empty last item takes up the rest of the last row, so its photos stay at the row height. */}
            <ul className="flex flex-wrap gap-2 after:grow-999 after:content-['']">
              {group.photos.map((photo) => (
                <PhotoTile key={photo.id} photo={photo} guests={guests} rowHeight={rowHeight} />
              ))}
            </ul>
          </div>
        </section>
      ))}
    </div>
  );
}

function photoCount(count: number): string {
  return `${count} ${count === 1 ? 'photo' : 'photos'}`;
}
