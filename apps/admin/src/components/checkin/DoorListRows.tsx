/**
 * The door list and feedback responses on a phone, with row-specific content inside one shared list frame.
 */
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { isJustIn, usernameOf } from '../../lib/checkin/door-list';
import { clubTime } from '../../lib/time/dates';
import type { Attendee } from '../../types/attendance';

type DoorListRowsProps<Row> = {
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  renderRow: (row: Row) => ReactNode;
  rowClassName?: (row: Row) => string;
};

/** Shared phone-list frame for the door list and feedback rows. */
export function DoorListRows<Row>({ rows, rowKey, renderRow, rowClassName }: DoorListRowsProps<Row>) {
  return (
    <ul>
      {rows.map((row) => <li key={rowKey(row)} className={rowClassName?.(row)}>{renderRow(row)}</li>)}
    </ul>
  );
}

export function DoorAttendeeRow({ attendee, now, onOpen, onRemove }: {
  attendee: Attendee;
  now: Date;
  onOpen: (attendee: Attendee) => void;
  onRemove: (attendee: Attendee) => void;
}) {
  const justIn = isJustIn(attendee, now);
  const name = `${attendee.firstName} ${attendee.lastName}`;
  return (
    <div className={`flex items-center gap-2 pr-2 ${justIn ? 'bg-yellow/10' : ''}`}>
      <button type="button" onClick={() => onOpen(attendee)} aria-label={`See all of ${name}`} className="grid min-w-0 flex-1 cursor-pointer content-center gap-0.5 py-3 pl-3.5 text-left">
        <span className="truncate font-display text-base font-bold">{name}</span>
        <span className={`truncate text-xs ${justIn ? 'text-yellow' : 'text-muted'}`}>
          {usernameOf(attendee.email)} · {clubTime(attendee.createdAt)}
        </span>
      </button>
      <button type="button" aria-label={`Remove ${name}`} onClick={() => onRemove(attendee)} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-slate hover:text-danger-soft">
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
