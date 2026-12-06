/**
 * Everything about one person on the door list, for whatever the table had to cut off: a long email, or a long
 * answer to a Google Form question.
 */
import { clubDateTime } from '../../lib/time/dates';
import type { Attendee } from '../../types/attendance';
import { Sheet } from '../ui/Sheet';
import { howLabel } from './door-list-labels';

type AttendeeSheetProps = { attendee: Attendee; onClose: () => void };

export function AttendeeSheet({ attendee, onClose }: AttendeeSheetProps) {
  const details: readonly (readonly [string, string])[] = [
    ['Email', attendee.email],
    ['Checked in', clubDateTime(attendee.createdAt)],
    ['How', howLabel(attendee)],
    ...Object.entries(attendee.answers),
  ];

  return (
    <Sheet kicker="Door list" title={`${attendee.firstName} ${attendee.lastName}`} closeLabel="Back to the door list" onClose={onClose}>
      <dl className="grid gap-3">
        {details.map(([label, value], index) => (
          // By place: a form question can share a name with a detail, like "Email".
          <div key={index} className="grid gap-0.5">
            <dt className="font-display text-sm font-bold text-muted">{label}</dt>
            <dd className="break-words whitespace-pre-line">{value}</dd>
          </div>
        ))}
      </dl>
    </Sheet>
  );
}
