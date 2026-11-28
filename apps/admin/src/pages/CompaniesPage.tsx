/**
 * The companies guests work at: each one's logo as it shows in a speaker's face on the site, its name, and how
 * many guests work there. Adding one or editing one (name, colour, logo and how it's framed) opens a sheet.
 */
import { Pencil, Plus, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { CompanySheet } from '../components/guests/CompanySheet';
import { Button } from '../components/ui/Button';
import { FormPageHeading } from '../components/ui/FormPageHeading';
import { StateBlock } from '../components/ui/StateBlock';
import { useCompanies } from '../hooks/useCompanies';
import { useGuests } from '../hooks/useGuests';
import { messageFor } from '../lib/server/errors';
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
        <AddCompanyButton onClick={() => setEditing({ kind: 'new' })} />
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
            body="Add one here, or from a guest's page when you pick where they work."
            action={<AddCompanyButton onClick={onAdd} />}
          />
        );
      }
      return (
        <ul className="grid gap-3">
          {companies.data.map((company) => {
            const count = guests.data?.filter((guest) => guest.companyId === company.id).length;
            return (
              <li key={company.id} className="flex items-center gap-4 rounded-card bg-card px-4 py-3 sm:px-5">
                <CompanyFace company={company} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-xl font-extrabold">{company.name}</p>
                  {count !== undefined && (
                    <p className="text-sm text-text-2">{`${count} ${count === 1 ? 'guest' : 'guests'}`}</p>
                  )}
                </div>
                <Button
                  variant="quiet"
                  size="small"
                  icon={<Pencil aria-hidden="true" className="size-4" />}
                  aria-label={`Edit ${company.name}`}
                  onClick={() => onEdit(company)}
                >
                  Edit
                </Button>
              </li>
            );
          })}
        </ul>
      );
  }
}

function AddCompanyButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="primary" size="small" icon={<Plus aria-hidden="true" className="size-4" />} onClick={onClick}>
      Add company
    </Button>
  );
}

/** The company's logo filling a white circle with a dashed ring in its colour, as a picked speaker's face shows it. */
function CompanyFace({ company }: { company: Company }) {
  return (
    <span className="relative m-1.5 grid size-14 shrink-0 place-items-center rounded-full bg-white">
      <span
        aria-hidden="true"
        style={{ borderColor: company.colour }}
        className="absolute -inset-1.5 rounded-full border-3 border-dashed"
      />
      {company.logoUrl ? (
        <img src={company.logoUrl} alt="" className="size-full rounded-full object-contain" />
      ) : (
        <span className="font-display text-xl font-extrabold text-ink">{company.name.charAt(0)}</span>
      )}
    </span>
  );
}
