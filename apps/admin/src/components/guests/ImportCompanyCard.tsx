/**
 * A company in a CSV import, drawn as its face on the site in its colour, with its name and its new or updated
 * label. Logos aren't in a CSV, so a new company shows its initial until a logo is framed on Companies.
 */
import type { Company, CompanyFields } from '../../types/company';
import { IMPORT_LABELS } from '../ui/import-labels';
import type { ImportEntry } from '../ui/import-view';
import { Tag } from '../ui/Tag';
import { CompanyFace } from './CompanyFace';
import { importedCompany } from './company-import';

export function ImportCompanyCard({ entry }: { entry: ImportEntry<Company, CompanyFields> }) {
  const company = importedCompany(entry);
  const logoUrl = entry.kind === 'updated' ? entry.item.after.logoUrl : null;
  const label = IMPORT_LABELS[entry.kind];
  return (
    <div className="flex items-center gap-4 rounded-card bg-card px-4 py-3">
      <CompanyFace company={{ ...company, logoUrl }} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-xl font-extrabold">{company.name}</p>
        <p className="font-display text-xs font-bold tracking-widest text-text-2 uppercase">{company.colour}</p>
      </div>
      <Tag tone={label.tag}>{label.text}</Tag>
    </div>
  );
}
