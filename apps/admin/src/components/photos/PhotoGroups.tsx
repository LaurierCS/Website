/**
 * The photo wall: every photo at its own shape, in rows that fill the width, in the groups the view asks for (by
 * event, the team credits, or by speaker). Each group's label takes the next accent in turn, like the departments
 * on Team. `size` sets the row height. Pressing a photo selects it, shift-pressing selects the run since the last
 * one, and Select all picks a whole group. Arrange turns one group into a list to put in order by dragging.
 */
import { useState } from 'react';
import { accentAt } from '../../lib/ui/accents';
import type { Guest } from '../../types/guest';
import type { Photo } from '../../types/photo';
import { ACCENT_FILLS } from '../ui/accent-styles';
import { ArrangeGroup } from './ArrangeGroup';
import { groupAnchor } from './photo-views';
import { PhotoTile } from './PhotoTile';
import type { WallGroup } from './wall-groups';
import { WALL_ROW_HEIGHTS, type WallSize } from './wall-sizes';

type PhotoGroupsProps = {
  groups: readonly WallGroup[];
  /** The guests by id, for the faces on each photo. */
  guests: ReadonlyMap<string, Guest>;
  size: WallSize;
  selected: ReadonlySet<string>;
  /** `run` is true for a shift-press, which selects everything since the last photo pressed. */
  onToggle: (photo: Photo, run: boolean) => void;
  onSelectAll: (photos: readonly Photo[]) => void;
};

const HEADER_BUTTON =
  'min-h-11 rounded-full px-3 font-display font-bold text-text-2 transition-colors duration-(--dur-fast) hover:text-white';

export function PhotoGroups({ groups, guests, size, selected, onToggle, onSelectAll }: PhotoGroupsProps) {
  // One group at a time is put in order, so a half-finished order elsewhere can't be forgotten.
  const [arranging, setArranging] = useState<string | null>(null);
  const rowHeight = WALL_ROW_HEIGHTS[size];

  return (
    <div className="grid gap-12">
      {groups.map((group, index) => {
        const isArranging = arranging === group.key && group.order !== null;
        return (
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
              {!isArranging && group.order !== null && group.photos.length > 1 && (
                <button
                  type="button"
                  disabled={arranging !== null}
                  onClick={() => setArranging(group.key)}
                  aria-label={`Arrange ${group.title}`}
                  className={`${HEADER_BUTTON} disabled:opacity-40`}
                >
                  Arrange
                </button>
              )}
              {!isArranging && (
                <button
                  type="button"
                  onClick={() => onSelectAll(group.photos)}
                  aria-label={`Select all of ${group.title}`}
                  className={HEADER_BUTTON}
                >
                  Select all
                </button>
              )}
            </div>
            <div className="mt-4">
              {isArranging && group.order !== null ? (
                <ArrangeGroup
                  title={group.title}
                  photos={group.photos}
                  order={group.order}
                  rowHeight={rowHeight}
                  onDone={() => setArranging(null)}
                />
              ) : (
                // The empty last item takes up the rest of the last row, so its photos stay at the row height.
                <ul className="flex flex-wrap gap-2 after:grow-999 after:content-['']">
                  {group.photos.map((photo) => (
                    <PhotoTile
                      key={photo.id}
                      photo={photo}
                      guests={guests}
                      rowHeight={rowHeight}
                      selected={selected.has(photo.id)}
                      selecting={selected.size > 0}
                      onToggle={(run) => onToggle(photo, run)}
                    />
                  ))}
                </ul>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function photoCount(count: number): string {
  return `${count} ${count === 1 ? 'photo' : 'photos'}`;
}
