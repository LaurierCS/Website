/**
 * Importing guests from a CSV file, as a print order: the file is checked against the saved guests and the
 * companies their company cells name, the new and updated guests come out of the press as their lines in the guest
 * book, and Import saves all of them or none.
 */
import { guestImport } from '../components/guests/guest-import';
import { ImportGuestLine } from '../components/guests/ImportGuestLine';
import { CsvImport } from '../components/ui/CsvImport';
import { CsvImportPage } from '../components/ui/CsvImportPage';
import type { ImportView } from '../components/ui/import-view';
import { useCompanies } from '../hooks/useCompanies';
import { useGuests, useImportGuests } from '../hooks/useGuests';
import { guestsCsv } from '../lib/csv/guests-csv';
import { PATHS } from '../paths';
import type { Company } from '../types/company';
import type { Guest, GuestFields } from '../types/guest';

const BACK = { to: PATHS.guests, section: 'Guests' };

/** The guests' import view, with each guest's line showing the company it names. */
function guestView(companies: readonly Company[]): ImportView<Guest, GuestFields> {
  const byId = new Map(companies.map((company) => [company.id, company]));
  return {
    ...guestImport(companies),
    front: (entry) => {
      const { companyId } = entry.kind === 'new' ? entry.item.fields : entry.item.after;
      return <ImportGuestLine entry={entry} company={(companyId && byId.get(companyId)) || null} />;
    },
  };
}

export function ImportGuestsPage() {
  const guests = useGuests();
  const companies = useCompanies();
  const saver = useImportGuests();
  return (
    <CsvImportPage title="Import guests" back={BACK} loadingLabel="Loading the guests" queries={[guests, companies]}>
      {guests.data && companies.data && (
        <CsvImport
          format={guestsCsv(companies.data)}
          saved={guests.data}
          view={guestView(companies.data)}
          saver={saver}
          back={BACK}
        />
      )}
    </CsvImportPage>
  );
}
