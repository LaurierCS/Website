/**
 * The door list: everyone checked in to the event, live. A table on wide screens and simple rows on a phone,
 * newest first, showing the latest few until "Show all". Execs can add someone by hand, take someone off (after
 * asking), export the list for FOSSA, and import one (a Google Form's responses) on a wide screen.
 */
import { RotateCw, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { generatePath } from 'react-router';
import { useRemoveAttendee } from '../../hooks/useAttendance';
import {
  type DoorListSort,
  NEWEST_FIRST,
  nextSort,
  sortAttendees,
  type SortColumn,
} from '../../lib/checkin/door-list';
import { attendanceExport } from '../../lib/csv/attendance-csv';
import { csvFile } from '../../lib/csv/csv-formats';
import { messageFor } from '../../lib/server/errors';
import { clubToday } from '../../lib/time/dates';
import { PATHS } from '../../paths';
import type { Attendee } from '../../types/attendance';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ExportCsvButton } from '../ui/ExportCsvButton';
import { ImportCsvLink } from '../ui/ImportCsvLink';
import { AddAttendeeSheet } from './AddAttendeeSheet';
import { AttendeeSheet } from './AttendeeSheet';
import { DoorAttendeeRow, DoorListRows } from './DoorListRows';
import { DoorListTable } from './DoorListTable';
import { LivePill } from './LivePill';

// Enough to see the last few arrivals at a glance; the rest are one press away.
const SHOWN_AT_FIRST = 5;

type DoorListProps = {
  eventId: string;
  /** The list as its query has it: loading, failed, or loaded. */
  attendance: Readonly<{ data: readonly Attendee[] | undefined; error: Error | null; refetch: () => Promise<unknown> }>;
  now: Date;
};

export function DoorList({ eventId, attendance, now }: DoorListProps) {
  const [sort, setSort] = useState<DoorListSort>(NEWEST_FIRST);
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<Attendee | null>(null);
  const [removing, setRemoving] = useState<Attendee | null>(null);
  const [adding, setAdding] = useState(false);
  const remove = useRemoveAttendee(eventId);

  const list = attendance.data;
  const sorted = list ? sortAttendees(list, sort) : [];
  const rows = showAll ? sorted : sorted.slice(0, SHOWN_AT_FIRST);
  const questions = [...new Set(sorted.flatMap((attendee) => Object.keys(attendee.answers)))];
  const exportList = list ? () => csvFile(attendanceExport(list), list, clubToday()) : null;

  const addButton = (className: string) => (
    <Button
      variant="quiet"
      size="small"
      className={className}
      icon={<UserPlus aria-hidden="true" className="size-4" />}
      onClick={() => setAdding(true)}
    >
      {/* One piece of text, so the button's gap doesn't land inside "Add attendee". */}
      <span>
        Add <span className="max-sm:hidden">attendee</span>
      </span>
    </Button>
  );

  return (
    <section aria-labelledby="door-list-title" className="grid grid-cols-1 gap-3 rounded-card bg-slate px-4.5 py-5 sm:gap-4 sm:px-7 sm:py-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="door-list-title" className="text-xl font-extrabold sm:text-2xl">
          Door list
        </h2>
        <span className="max-sm:ml-auto"><LivePill /></span>
        <div className="ml-auto flex gap-3 max-sm:hidden">
          {addButton('')}
          <ImportCsvLink to={generatePath(PATHS.importAttendance, { id: eventId })} />
          <ExportCsvButton getFile={exportList} />
        </div>
      </div>

      {attendance.error ? (
        <div role="alert" className="grid justify-items-start gap-3 rounded-field border-2 border-dashed border-danger-soft px-5 py-5">
          <p className="text-text-2">{messageFor(attendance.error)}</p>
          <Button
            variant="quiet"
            size="small"
            icon={<RotateCw aria-hidden="true" className="size-4" />}
            onClick={() => void attendance.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : list === undefined ? (
        <div role="status" aria-label="Loading the door list" className="h-48 animate-pulse rounded-field bg-well motion-reduce:animate-none" />
      ) : list.length === 0 ? (
        <p className="rounded-field bg-well px-5 py-8 text-center text-sm text-muted">
          No one has checked in yet. They'll show up here the moment they do.
        </p>
      ) : (
        // One dark well holds the people and Show all, so Show all reads as the list's last line.
        <div className="overflow-hidden rounded-field bg-well">
          <div className="max-md:hidden">
            <DoorListTable
              rows={rows}
              questions={questions}
              sort={sort}
              now={now}
              onSort={(column: SortColumn) => setSort((current) => nextSort(current, column))}
              onOpen={setOpen}
              onRemove={setRemoving}
            />
          </div>
          <div className="md:hidden">
            <DoorListRows
              rows={rows}
              rowKey={(attendee) => attendee.id}
              renderRow={(attendee) => (
                <DoorAttendeeRow attendee={attendee} now={now} onOpen={setOpen} onRemove={setRemoving} />
              )}
            />
          </div>
          {sorted.length > SHOWN_AT_FIRST && (
            <button
              type="button"
              onClick={() => setShowAll((shown) => !shown)}
              className="block min-h-11 w-full cursor-pointer px-4 font-display text-sm font-bold text-sky underline-offset-4 hover:underline"
            >
              {showAll ? 'Show the latest' : `Show all ${sorted.length}`}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:hidden">
        {addButton('w-full')}
        <ExportCsvButton getFile={exportList} short />
      </div>

      {open && <AttendeeSheet attendee={open} onClose={() => setOpen(null)} />}
      {adding && <AddAttendeeSheet eventId={eventId} onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog
          kind="delete"
          question={`Take ${removing.firstName} ${removing.lastName} off the list?`}
          detail="They'd need to check in again to be counted."
          confirmLabel="Remove"
          pendingLabel="Removing…"
          pending={remove.isPending}
          error={remove.isError ? messageFor(remove.error) : null}
          onConfirm={() => remove.mutate(removing, { onSuccess: () => setRemoving(null) })}
          onCancel={() => {
            remove.reset();
            setRemoving(null);
          }}
        />
      )}
    </section>
  );
}
