/**
 * The words the door list uses: its column headings and how each person got on the list.
 */
import type { SortColumn } from '../../lib/checkin/door-list';
import type { Attendee } from '../../types/attendance';

export const COLUMN_LABELS: Readonly<Record<SortColumn, string>> = {
  firstName: 'First name',
  lastName: 'Last name',
  email: 'Email',
  createdAt: 'Checked in',
  source: 'How',
};

/** How someone got on the list, e.g. "QR code" or "Added by Sam". */
export function howLabel({ source, addedBy }: Pick<Attendee, 'source' | 'addedBy'>): string {
  switch (source) {
    case 'qr':
      return 'QR code';
    case 'typed':
      return 'Typed the code';
    case 'manual':
      return addedBy ? `Added by ${addedBy.split(' ')[0]}` : 'Added by hand';
    case 'import':
      return 'Imported';
  }
}
