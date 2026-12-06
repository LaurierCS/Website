/**
 * The door list on a phone: one row per person, their name over their username and time, newest first. Tapping a
 * name shows everything about them; × takes them off the list.
 */
import { X } from 'lucide-react';
import { isJustIn, usernameOf } from '../../lib/checkin/door-list';
import { clubTime } from '../../lib/time/dates';
import type { Attendee } from '../../types/attendance';

type DoorListRowsProps = {
  rows: readonly Attendee[];
  now: Date;
  onOpen: (attendee: Attendee) => void;
  onRemove: (attendee: Attendee) => void;
};

export function DoorListRows({ rows, now, onOpen, onRemove }: DoorListRowsProps) {
  return (
    <ul>
      {rows.map((attendee) => {
        const justIn = isJustIn(attendee, now);
        const name = `${attendee.firstName} ${attendee.lastName}`;
        return (
          <li key={attendee.id} className={`flex items-center gap-2 pr-2 ${justIn ? 'bg-yellow/10' : ''}`}>
            <button
              type="button"
              onClick={() => onOpen(attendee)}
              aria-label={`See all of ${name}`}
              // The padding is on the button, so the whole row is the tap target.
              className="grid min-w-0 flex-1 cursor-pointer content-center gap-0.5 py-3 pl-3.5 text-left"
            >
              <span className="truncate font-display text-base font-bold">{name}</span>
              <span className={`truncate text-xs ${justIn ? 'text-yellow' : 'text-muted'}`}>
                {usernameOf(attendee.email)} · {clubTime(attendee.createdAt)}
              </span>
            </button>
            <button
              type="button"
              aria-label={`Remove ${name}`}
              onClick={() => onRemove(attendee)}
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-slate hover:text-danger-soft"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
