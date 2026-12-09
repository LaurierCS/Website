/**
 * Sortable tables for the door list and feedback. Each variant keeps its own row details while sharing the table
 * layout and keyboard-accessible sort headers.
 */
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { type DoorListSort, isJustIn, SORT_COLUMNS, type SortColumn } from '../../lib/checkin/door-list';
import { clubTime } from '../../lib/time/dates';
import {
  isFeedbackEdited,
  isFeedbackJustNow,
  type FeedbackSort,
  type FeedbackSortColumn,
} from '../../lib/feedback/feedback-list';
import type { Attendee } from '../../types/attendance';
import type { Feedback } from '../../types/feedback';
import { COLUMN_LABELS, howLabel } from './door-list-labels';
import { FEEDBACK_COLUMN_LABELS, FEEDBACK_LABELS } from '../feedback/feedback-labels';
import { RatingStars } from '../feedback/RatingStars';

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

type FeedbackTableProps = {
  variant: 'feedback';
  rows: readonly Feedback[];
  newest: Feedback | undefined;
  sort: FeedbackSort;
  now: Date;
  onSort: (column: FeedbackSortColumn) => void;
  onComment: (feedback: Feedback) => void;
};

const CELL = 'max-w-0 truncate px-4.5 py-3 text-left';

export function DoorListTable(props: DoorListTableProps | FeedbackTableProps) {
  return 'variant' in props ? <FeedbackTable {...props} /> : <DoorAttendanceTable {...props} />;
}

function DoorAttendanceTable({ rows, questions, sort, now, onSort, onOpen, onRemove }: DoorListTableProps) {
  return (
    <table className="w-full table-fixed text-sm">
      <colgroup>
        <col />
        <col />
        <col />
        <col className="w-40" />
        <col className="w-36" />
        {questions.map((question) => (
          <col key={question} />
        ))}
        <col className="w-14" />
      </colgroup>
      <thead className="bg-card font-display text-text-2">
        <tr>
          {SORT_COLUMNS.map((column) => (
            <SortHeader key={column} column={column} label={COLUMN_LABELS[column]} sort={sort} onSort={onSort} />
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
  );
}

const FEEDBACK_COLUMNS = ['rating', 'comment', 'firstName', 'lastName', 'email', 'createdAt'] as const;

function FeedbackTable({ rows, newest, sort, now, onSort, onComment }: FeedbackTableProps) {
  return (
    <table className="w-full table-fixed text-sm">
      <colgroup>
        <col className="w-28" />
        <col />
        <col className="w-28" />
        <col className="w-32" />
        <col className="w-48" />
        <col className="w-36" />
      </colgroup>
      <thead className="bg-card font-display text-text-2">
        <tr>
          {FEEDBACK_COLUMNS.map((column) => (
            <SortHeader
              key={column}
              column={column}
              label={FEEDBACK_COLUMN_LABELS[column]}
              sort={sort}
              onSort={onSort}
            />
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((feedback) => {
          const edited = isFeedbackEdited(feedback);
          const justNow = isFeedbackJustNow(feedback, newest, now);
          return (
            <tr key={feedback.attendanceId} className="border-t border-deep/40">
              <td className={CELL}><span className="inline-flex items-center gap-1"><RatingStars rating={feedback.rating} /><span>{feedback.rating}</span></span></td>
              <td className={CELL}>
                {feedback.comment ? (
                  <button type="button" onClick={() => onComment(feedback)} className="block max-w-full cursor-pointer truncate underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink" aria-label={`Read comment by ${feedback.firstName} ${feedback.lastName}`}>
                    {feedback.comment}
                  </button>
                ) : <span className="text-muted">{FEEDBACK_LABELS.noComment}</span>}
              </td>
              <td className={CELL}>{feedback.firstName}</td>
              <td className={CELL}>{feedback.lastName}</td>
              <td className={`${CELL} text-text-2`}>{feedback.email}</td>
              <td className={`${CELL} text-text-2`}>{clubTime(feedback.createdAt)}{edited && ` ${FEEDBACK_LABELS.edited}`}{justNow && ` ${FEEDBACK_LABELS.justNow}`}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

type SortHeaderProps<Column extends string> = {
  column: Column;
  label: string;
  sort: Readonly<{ column: Column; direction: 'ascending' | 'descending' }>;
  onSort: (column: Column) => void;
};

export function SortHeader<Column extends string>({ column, label, sort, onSort }: SortHeaderProps<Column>) {
  const sorted = sort.column === column;
  const Arrow = sort.direction === 'ascending' ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={sorted ? sort.direction : undefined} className="max-w-0 px-4.5 py-3 text-left">
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex max-w-full cursor-pointer items-center gap-1 font-display text-sm transition-colors duration-150 hover:text-white ${
          sorted ? 'font-extrabold text-white' : 'font-bold'
        }`}
      >
        <span className="truncate">{label}</span>
        {sorted && <Arrow aria-hidden="true" className="size-3.5 shrink-0 text-yellow" strokeWidth={2.5} />}
      </button>
    </th>
  );
}
