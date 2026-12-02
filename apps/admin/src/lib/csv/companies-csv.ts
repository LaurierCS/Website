/**
 * Companies as a CSV file: their name, brand colour and link. Their logos are files, framed on Companies, so they
 * aren't in the file. A row is checked by the company sheet's own rules.
 */
import type { Company, CompanyFields } from '../../types/company';
import { CompanyFormSchema, toCompanyFields } from '../form/company-form';
import { csvFormat, problemsIn, type RowResult } from './csv-formats';

export const COMPANIES_CSV = csvFormat({
  fileName: 'lcs-companies',
  columns: ['id', 'name', 'colour', 'link'],
  toRow: (company: Company) => ({
    id: company.id,
    name: company.name,
    colour: company.colour,
    link: company.link ?? '',
  }),
  fromRow: (cell): RowResult<CompanyFields> => {
    const parsed = CompanyFormSchema.safeParse({ name: cell('name'), colour: cell('colour').trim(), link: cell('link') });
    if (!parsed.success) return { ok: false, problems: problemsIn(parsed.error, { colour: 'Write colour like #268af9.' }) };
    return { ok: true, fields: toCompanyFields(parsed.data) };
  },
});
