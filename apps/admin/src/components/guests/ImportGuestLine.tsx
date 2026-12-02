/**
 * A guest in a CSV import, drawn as their line in the guest book with its new or updated label. Headshots aren't
 * in a CSV, so a new guest shows their initial until one is added on their page.
 */
import type { Company } from '../../types/company';
import type { Guest, GuestFields } from '../../types/guest';
import { IMPORT_LABELS } from '../ui/import-labels';
import type { ImportEntry } from '../ui/import-view';
import { Tag } from '../ui/Tag';
import { CompanyMark } from './CompanyMark';
import { GuestHeadshot } from './GuestHeadshot';
import { importedGuest } from './guest-import';

type ImportGuestLineProps = {
  entry: ImportEntry<Guest, GuestFields>;
  /** The company the guest will work at, or null for none. */
  company: Company | null;
};

export function ImportGuestLine({ entry, company }: ImportGuestLineProps) {
  const guest = importedGuest(entry);
  const label = IMPORT_LABELS[entry.kind];
  return (
    <div className="flex items-center gap-4 rounded-card bg-card px-4 py-3.5 sm:px-5">
      <GuestHeadshot url={entry.kind === 'updated' ? entry.item.after.pictureUrl : null} name={guest.name} />
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl font-extrabold break-words sm:text-2xl">{guest.name}</p>
        {guest.title && <p className="text-sm break-words text-text-2">{guest.title}</p>}
        <p className="mt-1 font-display text-xs font-bold text-text-2">
          <CompanyMark company={company} />
        </p>
      </div>
      <Tag tone={label.tag}>{label.text}</Tag>
    </div>
  );
}
