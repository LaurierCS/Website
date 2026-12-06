/**
 * The door list as a table, on wider screens: a column per detail and one per extra question a Google Form asked.
 * Every header sorts by its column. Long text is cut off, so each first name opens everything about that person,
 * and the person who just came in is tinted yellow so the door can spot them.
 */
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { type DoorListSort, isJustIn, SORT_COLUMNS, type SortColumn } from '../../lib/checkin/door-list';
import { clubTime } from '../../lib/time/dates';
import type { Attendee } from '../../types/attendance';
import { COLUMN_LABELS, howLabel } from './door-list-labels';

type DoorListTableProps = {
  rows: readonly Attendee[];
  /** The extra questions anyone on the list answered, a column each. */
  questions: readonly string[];
  sort: DoorListSort;
  now: Date;
  onSort: (column: SortColumn) => void;
  onOpen: (attendee: Attendee) => void;
  onRemove: (attendee: Attendee) => void;
};

const CELL = 'max-w-0 truncate px-4.5 py-3 text-left';

export function DoorListTable({ rows, questions, sort, now, onSort, onOpen, onRemove }: DoorListTableProps) {
  return (
    <div className="overflow-x-auto rounded-field bg-well">
      <table className="w-full min-w-260 table-fixed text-sm">
        <colgroup>
          <col className="w-45" />
          <col className="w-45" />
          <col className="w-75" />
          <col className="w-45" />
          <col className="w-40" />
          {questions.map((question) => (
            <col key={question} className="w-50" />
          ))}
          <col className="w-14" />
        </colgroup>
        <thead className="bg-card font-display text-text-2">
          <tr>
            {SORT_COLUMNS.map((column) => (
              <SortHeader key={column} column={column} sort={sort} onSort={onSort} />
            ))}
            {questions.map((question) => (
              <th key={question} scope="col" className={`${CELL} font-bold`}>
                {question}
              </th>
            ))}
            <th scope="col" className="px-4.5">
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((attendee) => {
            const justIn = isJustIn(attendee, now);
            return (
              <tr key={attendee.id} className={`border-t border-deep/40 ${justIn ? 'bg-yellow/10' : ''}`}>
                <td className={CELL}>
                  <button
                    type="button"
                    onClick={() => onOpen(attendee)}
                    className="max-w-full cursor-pointer truncate underline-offset-4 hover:underline"
                    aria-label={`See all of ${attendee.firstName} ${attendee.lastName}`}
                  >
                    {attendee.firstName}
                  </button>
                </td>
                <td className={CELL}>{attendee.lastName}</td>
                <td className={`${CELL} text-text-2`}>{attendee.email}</td>
                <td className={`${CELL} ${justIn ? 'text-yellow' : 'text-text-2'}`}>
                  {clubTime(attendee.createdAt)}
                  {justIn && ' · just now'}
                </td>
                <td className={`${CELL} text-muted`}>{howLabel(attendee)}</td>
                {questions.map((question) => (
                  <td key={question} className={`${CELL} text-text-2`}>
                    {attendee.answers[question] ?? ''}
                  </td>
                ))}
                <td className="px-2.5 text-right">
                  <button
                    type="button"
                    aria-label={`Remove ${attendee.firstName} ${attendee.lastName}`}
                    onClick={() => onRemove(attendee)}
                    className="grid size-9 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-slate hover:text-danger-soft"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type SortHeaderProps = { column: SortColumn; sort: DoorListSort; onSort: (column: SortColumn) => void };

function SortHeader({ column, sort, onSort }: SortHeaderProps) {
  const sorted = sort.column === column;
  const Arrow = sort.direction === 'ascending' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={sorted ? sort.direction : undefined} className="px-4.5 py-3 text-left">
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex cursor-pointer items-center gap-1 font-display text-sm transition-colors duration-150 hover:text-white ${
          sorted ? 'font-extrabold text-white' : 'font-bold'
        }`}
      >
        {COLUMN_LABELS[column]}
        {sorted && <Arrow aria-hidden="true" className="size-3.5 text-yellow" strokeWidth={2.5} />}
      </button>
    </th>
  );
}
