/**
 * How guests read in a CSV import: a guest's name, every field in their details, and their lines on the print
 * order. Their line itself is `ImportGuestLine`. A guest's company is saved as its id, so the view is made with the
 * companies, to say each one's name.
 */
import type { Company } from '../../types/company';
import type { Guest, GuestFields } from '../../types/guest';
import type { FieldChange } from '../ui/FieldChanges';
import type { ImportEntry, ImportView, OrderItem } from '../ui/import-view';

type GuestEntry = ImportEntry<Guest, GuestFields>;

/** The guest as they will be once imported. */
export function importedGuest(entry: GuestEntry): GuestFields {
  return entry.kind === 'new' ? entry.item.fields : entry.item.after;
}

// What each column is called on the print order, and how its new value reads there.
const ORDER_LINES: Readonly<Record<string, (after: string) => OrderItem>> = {
  name: (after) => ({ label: 'name', value: `→ ${after}` }),
  title: (after) => ({ label: 'title', value: `→ ${after || 'none'}` }),
  company: (after) => ({ label: 'company', value: `→ ${after || 'none'}` }),
  link_url: (after) => ({ label: 'link', value: after ? 'new link' : 'removed' }),
};

/** A field as the details show it. `before` is left out for a new guest, who has nothing to compare. */
function field(label: string, before: string | undefined, after: string): FieldChange {
  return { label, before: before ?? null, after };
}

/** The guests' import view, without the line itself. `companies` name each guest's company. */
export function guestImport(companies: readonly Company[]): Omit<ImportView<Guest, GuestFields>, 'front'> {
  const byId = new Map(companies.map((company) => [company.id, company]));
  const companyName = (guest: GuestFields) => (guest.companyId ? (byId.get(guest.companyId)?.name ?? null) : null);
  return {
    noun: { one: 'guest', many: 'guests' },
    piece: 'line',
    arrangement: 'rows',
    nameOf: (entry) => importedGuest(entry).name,
    fields: (entry) => {
      const was = entry.kind === 'updated' ? entry.item.before : undefined;
      const will = importedGuest(entry);
      return {
        short: [
          field('Name', was?.name, will.name),
          field('Title', was && (was.title ?? 'None'), will.title ?? 'None'),
          field('Company', was && (companyName(was) ?? 'None'), companyName(will) ?? 'None'),
          field('Link', was && (was.linkUrl ?? 'None'), will.linkUrl ?? 'None'),
        ],
      };
    },
    orderItems: (entry) => {
      if (entry.kind === 'updated') {
        return entry.item.cells.flatMap(({ column, after }) => {
          const line = ORDER_LINES[column];
          return line ? [line(after)] : [];
        });
      }
      const guest = entry.item.fields;
      return [{ label: [guest.title, companyName(guest)].filter(Boolean).join(' · '), value: '' }];
    },
  };
}
