/**
 * The guest book: one dark page with a pink margin line, one ruled line per guest. Guests not on an event yet come
 * first, under their own heading, as a short list to finish (their photos can't be tagged until they're on one);
 * it's gone once everyone is. Then everyone else, latest talk first. Deleting a guest asks first and says which
 * events and photos they come off.
 */
import { useId, useState } from 'react';
import { useDeleteGuest } from '../../hooks/useGuests';
import { messageFor } from '../../lib/server/errors';
import type { GuestBookLine } from '../../types/guest';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { BOOK_COLUMNS } from './book-columns';
import { bookSections } from './book-sections';
import { deleteDetail } from './guest-words';
import { GuestLine } from './GuestLine';

const COLUMN_LABEL = 'font-display text-xs font-bold tracking-widest text-text-2 uppercase';

type GuestBookProps = {
  lines: readonly GuestBookLine[];
  /** The name of the guest just saved, whose line is marked, or null. */
  savedName: string | null;
};

export function GuestBook({ lines, savedName }: GuestBookProps) {
  const deletion = useDeleteGuest();
  const [deleting, setDeleting] = useState<GuestBookLine | null>(null);
  const { waiting, spoken } = bookSections(lines);
  const waitingId = useId();
  const stopDeleting = () => {
    setDeleting(null);
    deletion.reset();
  };
  const lineFor = (line: GuestBookLine) => (
    <GuestLine
      key={line.guest.id}
      line={line}
      justSaved={line.guest.name === savedName}
      onDelete={() => setDeleting(line)}
    />
  );

  return (
    <section
      aria-label="Guest book"
      className="relative overflow-hidden rounded-card border border-line bg-card py-5 pr-2 pl-9 shadow-(--shadow-float) sm:py-7 sm:pr-5 sm:pl-16"
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-4 w-0.5 bg-pink sm:left-9" />
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Guest book</h2>
        <p className="text-sm text-text-2">Every speaker LCS has had, latest talk first</p>
      </div>

      {waiting.length > 0 && (
        <section aria-labelledby={waitingId} className="mt-5">
          <h3 id={waitingId} className="flex flex-wrap items-center gap-2 font-display text-lg font-extrabold">
            <span className="rounded-tag bg-orange px-2.5 py-0.5 text-ink">Not on an event yet</span>
            <span className="text-sm text-text-2">{waiting.length}</span>
          </h3>
          <p className="mt-1 text-sm text-text-2">Pick the event they spoke at, so their photos can be tagged.</p>
          <ul className="mt-2">{waiting.map(lineFor)}</ul>
        </section>
      )}

      {spoken.length > 0 && (
        <section aria-label="By latest talk" className={waiting.length > 0 ? 'mt-8' : undefined}>
          <div aria-hidden="true" className={`mt-4 hidden gap-x-5 border-b-2 border-line pb-2 lg:grid ${BOOK_COLUMNS}`}>
            <span className={`col-span-2 ${COLUMN_LABEL}`}>Guest</span>
            <span className={COLUMN_LABEL}>Company</span>
            <span className={COLUMN_LABEL}>Spoke</span>
          </div>
          <ul className="mt-2 lg:mt-0">{spoken.map(lineFor)}</ul>
        </section>
      )}

      {deleting && (
        <ConfirmDialog
          kind="delete"
          question={`Delete ${deleting.guest.name}?`}
          detail={deleteDetail(deleting.events, deleting.photos)}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          pending={deletion.isPending}
          error={deletion.isError ? messageFor(deletion.error) : null}
          onConfirm={() => deletion.mutate(deleting.guest, { onSuccess: stopDeleting })}
          onCancel={stopDeleting}
        />
      )}
    </section>
  );
}
