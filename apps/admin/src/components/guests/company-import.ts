/**
 * How companies read in a CSV import: a company's name, every field in its details, and its lines on the print
 * order. Its card itself is `ImportCompanyCard`.
 */
import type { Company, CompanyFields } from '../../types/company';
import type { FieldChange } from '../ui/FieldChanges';
import type { ImportEntry, ImportView, OrderItem } from '../ui/import-view';

type CompanyEntry = ImportEntry<Company, CompanyFields>;

/** The company as it will be once imported. */
export function importedCompany(entry: CompanyEntry): CompanyFields {
  return entry.kind === 'new' ? entry.item.fields : entry.item.after;
}

// What each column is called on the print order, and how its new value reads there.
const ORDER_LINES: Readonly<Record<string, (after: string) => OrderItem>> = {
  name: (after) => ({ label: 'name', value: `→ ${after}` }),
  colour: (after) => ({ label: 'colour', value: `→ ${after}` }),
  link: (after) => ({ label: 'link', value: after ? 'new link' : 'removed' }),
};

/** A field as the details show it. `before` is left out for a new company, which has nothing to compare. */
function field(label: string, before: string | undefined, after: string): FieldChange {
  return { label, before: before ?? null, after };
}

export const COMPANY_IMPORT = {
  noun: { one: 'company', many: 'companies' },
  piece: 'card',
  arrangement: 'cards',
  nameOf: (entry) => importedCompany(entry).name,
  fields: (entry) => {
    const was = entry.kind === 'updated' ? entry.item.before : undefined;
    const will = importedCompany(entry);
    return {
      short: [
        field('Name', was?.name, will.name),
        field('Colour', was?.colour, will.colour),
        field('Link', was && (was.link ?? 'None'), will.link ?? 'None'),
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
    return [{ label: entry.item.fields.colour, value: '' }];
  },
} satisfies Omit<ImportView<Company, CompanyFields>, 'front'>;
