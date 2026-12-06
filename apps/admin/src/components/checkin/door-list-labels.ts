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

/**
 * How someone got on the list, in a word or two so it fits its column: "QR Code" when they scanned it, "Link" when
 * they opened the check-in page and typed the code, "Admin: <name>" when an exec added them, or "Imported".
 */
export function howLabel({ source, addedBy }: Pick<Attendee, 'source' | 'addedBy'>): string {
  switch (source) {
    case 'qr':
      return 'QR Code';
    case 'typed':
      return 'Link';
    case 'manual':
      return addedBy ? `Admin: ${addedBy}` : 'Admin';
    case 'import':
      return 'Imported';
  }
}
