/**
 * Guests as a CSV file: their name, title, company and link. The headshot is a file, and the events they speak at
 * are set on the guest's page or the event's Speakers tab, so neither is in the file. The company is written as
 * its name and has to be one already on Companies.
 */
import type { Company } from '../../types/company';
import type { Guest, GuestFields } from '../../types/guest';
import { EMPTY_GUEST_FORM, GuestFormSchema, toGuestFields } from '../form/guest-form';
import { csvFormat, problemsIn, type RowResult } from './csv-formats';

/** The guests format. `companies` are the ones a row's company may name. */
export function guestsCsv(companies: readonly Company[]) {
  const nameOf = new Map(companies.map((company) => [company.id, company.name]));
  // Names are unique as written, so the exact name finds its company; a name in another case still finds one.
  const idOf = new Map(companies.map((company) => [company.name, company.id]));
  const idOfAnyCase = new Map(companies.map((company) => [company.name.toLowerCase(), company.id]));
  return csvFormat({
    fileName: 'lcs-guests',
    columns: ['id', 'name', 'title', 'company', 'link_url'],
    toRow: (guest: Guest) => ({
      id: guest.id,
      name: guest.name,
      title: guest.title ?? '',
      company: (guest.companyId && nameOf.get(guest.companyId)) ?? '',
      link_url: guest.linkUrl ?? '',
    }),
    fromRow: (cell): RowResult<GuestFields> => {
      const companyName = cell('company').trim();
      const companyId = companyName === '' ? '' : (idOf.get(companyName) ?? idOfAnyCase.get(companyName.toLowerCase()));
      const parsed = GuestFormSchema.safeParse({
        ...EMPTY_GUEST_FORM,
        name: cell('name'),
        title: cell('title'),
        companyId: companyId ?? '',
        linkUrl: cell('link_url'),
      });
      const problems = [
        ...(companyId === undefined ? [`There's no company called ${companyName}. Add it on Companies first, or leave company empty.`] : []),
        ...(parsed.success ? [] : problemsIn(parsed.error, {})),
      ];
      if (!parsed.success || problems.length > 0) return { ok: false, problems };
      return { ok: true, fields: toGuestFields(parsed.data) };
    },
  });
}
