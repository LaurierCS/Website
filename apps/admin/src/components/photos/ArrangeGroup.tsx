/**
 * One group of the wall while it's being put in order. Drag a photo to its new place, or focus it and press Space,
 * then the arrow keys, then Space again; each photo also has buttons to move it one place earlier or later. The
 * numbers show the new order as it changes. Nothing is saved until Save order, and Cancel puts it all back; both
 * float in the bottom corner of the screen (along the bottom on a phone), so they're in view however long the group.
 */
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type ReactNode, type SyntheticEvent } from 'react';
import { useReorderPhotos } from '../../hooks/usePhotos';
import { messageFor } from '../../lib/server/errors';
import { photoName, type Photo, type PhotoOrder } from '../../types/photo';
import { Button } from '../ui/Button';

type ArrangeGroupProps = {
  /** The group's name, for the floating actions. */
  title: string;
  photos: readonly Photo[];
  order: PhotoOrder;
  /** The wall's row height, a CSS length. */
  rowHeight: string;
  /** Called once the order is saved, or on Cancel. */
  onDone: () => void;
};

export function ArrangeGroup({ title, photos, order, rowHeight, onDone }: ArrangeGroupProps) {
  const [ids, setIds] = useState(() => photos.map((photo) => photo.id));
  const reorder = useReorderPhotos();
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  // A press has to move a little (or, on a phone, be held) before it drags, so taps on the buttons and scrolling
  // the page still work.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const move = (from: number, to: number) => setIds((current) => arrayMove(current, from, to));
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  };

  return (
    // Room at the bottom, so the last photos can scroll clear of the floating actions.
    <div className="grid gap-4 pb-44 sm:pb-36">
      <p className="text-sm text-text-2">
        Drag the photos into order, or use the arrows on each one. The first comes first on the site.
      </p>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={ids} strategy={rectSortingStrategy}>
          <ol aria-label="New order" className="flex flex-wrap gap-2 after:grow-999 after:content-['']">
            {ids.flatMap((id, index) => {
              const photo = byId.get(id);
              if (!photo) return [];
              return [
                <ArrangeTile
                  key={id}
                  photo={photo}
                  place={index + 1}
                  count={ids.length}
                  rowHeight={rowHeight}
                  onEarlier={() => move(index, index - 1)}
                  onLater={() => move(index, index + 1)}
                />,
              ];
            })}
          </ol>
        </SortableContext>
      </DndContext>
      <section
        aria-label={`Arranging ${title}`}
        className="fixed inset-x-4 bottom-4 z-20 grid gap-3 rounded-card border-2 border-yellow bg-card p-4 shadow-(--shadow-float) sm:left-auto sm:w-96"
      >
        <p className="font-display text-lg font-extrabold">{`Arranging ${title}`}</p>
        {reorder.isError && (
          <p role="alert" className="rounded-field bg-danger px-3 py-2 text-danger-ink">
            {`${messageFor(reorder.error)} The order is as it was.`}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            variant="primary"
            size="small"
            disabled={reorder.isPending}
            onClick={() => reorder.mutate({ order, ids }, { onSuccess: onDone })}
          >
            {reorder.isPending ? 'Saving…' : 'Save order'}
          </Button>
          <Button variant="quiet" size="small" disabled={reorder.isPending} onClick={onDone}>
            Cancel
          </Button>
        </div>
      </section>
    </div>
  );
}

type ArrangeTileProps = {
  photo: Photo;
  place: number;
  count: number;
  rowHeight: string;
  onEarlier: () => void;
  onLater: () => void;
};

/** A photo being put in order: its new place, and buttons to move it one place either way. */
function ArrangeTile({ photo, place, count, rowHeight, onEarlier, onLater }: ArrangeTileProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id });
  const ratio = photo.width / photo.height;
  const name = photoName(photo);

  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`${name}, ${place} of ${count}`}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        flexGrow: ratio,
        flexBasis: `calc(${rowHeight} * ${ratio})`,
      }}
      className={`relative cursor-grab touch-manipulation overflow-hidden rounded-field bg-slate active:cursor-grabbing max-sm:rounded-md ${
        isDragging ? 'z-10 shadow-(--shadow-float)' : ''
      }`}
    >
      <img
        src={photo.url}
        alt=""
        width={photo.width}
        height={photo.height}
        draggable={false}
        className="block h-auto w-full"
      />
      <span className="absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-yellow font-display text-sm font-extrabold text-ink sm:top-2.5 sm:left-2.5 sm:size-8 sm:text-base">
        {place}
      </span>
      <span className="absolute right-1.5 bottom-1.5 flex gap-1 sm:right-2.5 sm:bottom-2.5 sm:gap-1.5">
        <MoveButton label={`Move ${name} earlier`} disabled={place === 1} onClick={onEarlier}>
          <ChevronLeft aria-hidden="true" className="size-5" />
        </MoveButton>
        <MoveButton label={`Move ${name} later`} disabled={place === count} onClick={onLater}>
          <ChevronRight aria-hidden="true" className="size-5" />
        </MoveButton>
      </span>
    </li>
  );
}

type MoveButtonProps = { label: string; disabled: boolean; onClick: () => void; children: ReactNode };

// The photo under a button listens for presses and keys to start a drag; the button keeps its own to itself.
const keepToButton = (event: SyntheticEvent) => event.stopPropagation();

/** Moves a photo one place. 32px on a phone, where the photos are small; 44px from a tablet up. */
function MoveButton({ label, disabled, onClick, children }: MoveButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      onMouseDown={keepToButton}
      onTouchStart={keepToButton}
      onKeyDown={keepToButton}
      className="grid size-8 place-items-center rounded-full bg-ink/85 sm:size-11 text-white transition-[scale,opacity] duration-(--dur-fast) active:scale-97 disabled:opacity-40 motion-reduce:transition-none"
    >
      {children}
    </button>
  );
}
