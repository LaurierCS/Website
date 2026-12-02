/**
 * The companies guests work at, one row each (`CompanyRow`) with Edit and Delete. Adding one or editing one (name,
 * colour, link, logo and how it's framed) opens a sheet. The list exports and imports as a CSV file too.
 */
import { Plus, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { CompanyRow } from '../components/guests/CompanyRow';
import { CompanySheet } from '../components/guests/CompanySheet';
import { Button } from '../components/ui/Button';
import { ExportCsvButton } from '../components/ui/ExportCsvButton';
import { FormPageHeading } from '../components/ui/FormPageHeading';
import { ImportCsvLink } from '../components/ui/ImportCsvLink';
import { StateBlock } from '../components/ui/StateBlock';
import { useCompanies } from '../hooks/useCompanies';
import { useGuests } from '../hooks/useGuests';
import { COMPANIES_CSV } from '../lib/csv/companies-csv';
import { csvFile } from '../lib/csv/csv-formats';
import { messageFor } from '../lib/server/errors';
import { clubToday } from '../lib/time/dates';
import { PATHS } from '../paths';
import type { Company } from '../types/company';

// Which sheet is open: none, adding a company, or editing one.
type Editing = { kind: 'none' } | { kind: 'new' } | { kind: 'edit'; company: Company };

export function CompaniesPage() {
  const [editing, setEditing] = useState<Editing>({ kind: 'none' });
  const close = () => setEditing({ kind: 'none' });

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <FormPageHeading title="Companies" back={{ to: PATHS.guests, section: 'Guests' }} />
        </div>
        <div className="flex flex-wrap gap-3">
          <ExportCompaniesButton />
          <ImportCsvLink to={PATHS.importCompanies} />
          <AddCompanyButton onClick={() => setEditing({ kind: 'new' })} />
        </div>
      </div>
      <div className="mt-8">
        <CompanyList
          onAdd={() => setEditing({ kind: 'new' })}
          onEdit={(company) => setEditing({ kind: 'edit', company })}
        />
      </div>
      {editing.kind !== 'none' && (
        <CompanySheet
          company={editing.kind === 'edit' ? editing.company : null}
          onDone={close}
          onClose={close}
        />
      )}
    </main>
  );
}

/** Every company, or why they aren't shown: still loading, failed, or none yet. */
type CompanyListProps = { onAdd: () => void; onEdit: (company: Company) => void };

function CompanyList({ onAdd, onEdit }: CompanyListProps) {
  const companies = useCompanies();
  // How many guests work at each; the counts are extra, so until the guests load (or if they can't) they're left off.
  const guests = useGuests();

  switch (companies.status) {
    case 'pending':
      return (
        <div role="status" aria-label="Loading the companies" className="grid gap-3">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-20 animate-pulse rounded-card bg-card motion-reduce:animate-none" />
          ))}
        </div>
      );
    case 'error':
      return (
        <StateBlock
          tone="failed"
          mascot="doug"
          title={messageFor(companies.error)}
          body="Check your connection, then try again. Nothing was changed."
          action={
            <Button
              variant="primary"
              size="small"
              icon={<RotateCw aria-hidden="true" className="size-4" />}
              onClick={() => void companies.refetch()}
            >
              Try again
            </Button>
          }
        />
      );
    case 'success':
      if (companies.data.length === 0) {
        return (
          <StateBlock
            tone="calm"
            mascot="krill"
            title="No companies yet."
            body="Add the first one here, then pick it on a guest's page."
            action={<AddCompanyButton onClick={onAdd} />}
          />
        );
      }
      return (
        <ul className="grid gap-3">
          {companies.data.map((company) => (
            <CompanyRow
              key={company.id}
              company={company}
              guestCount={guests.data?.filter((guest) => guest.companyId === company.id).length}
              onEdit={() => onEdit(company)}
            />
          ))}
        </ul>
      );
  }
}

/** Saves every company as a CSV file (logos stay on Companies). */
function ExportCompaniesButton() {
  const companies = useCompanies();
  return (
    <ExportCsvButton
      getFile={companies.status === 'success' ? () => csvFile(COMPANIES_CSV, companies.data, clubToday()) : null}
    />
  );
}

function AddCompanyButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="primary" size="small" icon={<Plus aria-hidden="true" className="size-4" />} onClick={onClick}>
      Add company
    </Button>
  );
}
