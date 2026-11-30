/**
 * What to do with the selected photos, all at once: a short row of actions floating over the wall, small enough
 * to leave the photos in view on a phone. Event, Guest, Describe, Credits and On page each open a sheet with their
 * one field; Delete asks first; with one photo selected, Edit opens it. The bar says what changed.
 */
import {
  CalendarDays,
  Clapperboard,
  Globe,
  PenLine,
  Text,
  Trash2,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { generatePath, Link } from 'react-router';
import { useChangePhotos, useDeletePhotos, useTagGuest } from '../../hooks/usePhotos';
import { messageFor } from '../../lib/server/errors';
import { PATHS } from '../../paths';
import type { Event } from '../../types/event';
import type { Photo } from '../../types/photo';
import type { Speakers } from '../../types/speakers';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { BulkSheet, type BulkAction } from './BulkSheet';

// The actions that open a sheet, in the order the bar shows them. A new one is one entry here and one in the sheet.
const SHEET_ACTIONS: ReadonlyArray<{ action: BulkAction; label: string; icon: LucideIcon }> = [
  { action: 'event', label: 'Event', icon: CalendarDays },
  { action: 'guest', label: 'Guest', icon: UserPlus },
  { action: 'describe', label: 'Describe', icon: Text },
  { action: 'credits', label: 'Credits', icon: Clapperboard },
  { action: 'page', label: 'On page', icon: Globe },
];

// Each action is an icon over its name, so six fit across a phone and each is still a 44px target.
const ACTION =
  'flex min-h-14 min-w-11 flex-1 flex-col items-center justify-center gap-1 rounded-field px-1 font-display text-xs font-bold transition-[background-color,color,scale] duration-(--dur-fast) active:scale-97 motion-reduce:transition-none sm:min-w-20';

type BulkBarProps = {
  photos: readonly Photo[];
  events: readonly Event[];
  /** The speakers of the selected photos' events, the only guests that can be tagged. */
  speakers: Speakers;
  onClear: () => void;
};

export function BulkBar({ photos, events, speakers, onClear }: BulkBarProps) {
  const change = useChangePhotos();
  const tag = useTagGuest();
  const deletion = useDeletePhotos();
  const [open, setOpen] = useState<BulkAction | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const ids = photos.map((photo) => photo.id);
  const count = `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}`;
  const only = photos.length === 1 ? photos[0] : undefined;
  const failed = change.isError ? change.error : tag.isError ? tag.error : null;

  // Each sheet starts clean, so an earlier failure or "done" isn't shown after a later change.
  const openSheet = (action: BulkAction) => {
    setDone(null);
    change.reset();
    tag.reset();
    setOpen(action);
  };
  const finish = (said: string) => {
    setOpen(null);
    setDone(said);
  };

  return (
    <section
      aria-label="Selected photos"
      className="grid gap-1 rounded-card border-2 border-yellow bg-card p-2 shadow-(--shadow-float) sm:mx-auto sm:w-fit sm:min-w-lg"
    >
      <div className="flex items-center justify-between gap-3 pl-2">
        <div className="grid">
          <p className="font-display text-lg font-extrabold">{`${count} selected`}</p>
          {done && (
            <p role="status" className="text-sm text-text-2">
              {done}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label="Clear"
          onClick={onClear}
          className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-line transition-colors duration-(--dur-fast) hover:bg-slate"
        >
          <X aria-hidden="true" className="size-4.5" />
        </button>
      </div>
      <div className="flex gap-0.5">
        {only && (
          <Link to={generatePath(PATHS.editPhoto, { id: only.id })} className={`${ACTION} bg-yellow text-ink`}>
            <PenLine aria-hidden="true" className="size-5" />
            Edit
          </Link>
        )}
        {SHEET_ACTIONS.map(({ action, label, icon: Icon }) => (
          <button
            key={action}
            type="button"
            onClick={() => openSheet(action)}
            className={`${ACTION} text-text-2 hover:bg-slate hover:text-white`}
          >
            <Icon aria-hidden="true" className="size-5 text-white" />
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`${ACTION} text-danger-soft hover:bg-slate`}
        >
          <Trash2 aria-hidden="true" className="size-5" />
          Delete
        </button>
      </div>
      {open && (
        <BulkSheet
          action={open}
          count={count}
          events={events}
          speakers={speakers}
          busy={change.isPending || tag.isPending}
          error={failed && messageFor(failed)}
          onChange={(changes, said) =>
            change.mutate({ ids, changes }, { onSuccess: () => finish(said) })
          }
          onTag={(guestId) =>
            tag.mutate({ ids, guestId }, { onSuccess: () => finish(`Tagged the guest in ${count}.`) })
          }
          onClose={() => setOpen(null)}
        />
      )}
      {confirming && (
        <ConfirmDialog
          kind="delete"
          question={`Delete ${count}?`}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          pending={deletion.isPending}
          error={deletion.isError ? messageFor(deletion.error) : null}
          onConfirm={() =>
            deletion.mutate(photos, {
              onSuccess: () => {
                setConfirming(false);
                onClear();
              },
            })
          }
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}
