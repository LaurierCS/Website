/**
 * One company on Companies: its logo as it shows in a speaker's face on the site, its name, how many guests work
 * there, and Edit and Delete, like a ticket on Events. Delete asks first, names the company and says what goes
 * with it.
 */
import { Pencil, Trash } from 'lucide-react';
import { useState } from 'react';
import { useDeleteCompany } from '../../hooks/useCompanies';
import { messageFor } from '../../lib/server/errors';
import type { Company } from '../../types/company';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';

type CompanyRowProps = {
  company: Company;
  /** How many guests work there; left off until the guests have loaded, or when they couldn't be. */
  guestCount: number | undefined;
  onEdit: () => void;
};

export function CompanyRow({ company, guestCount, onEdit }: CompanyRowProps) {
  const [confirming, setConfirming] = useState(false);
  const deletion = useDeleteCompany();

  function stopConfirming() {
    setConfirming(false);
    deletion.reset();
  }

  return (
    <li className="flex flex-wrap items-center gap-4 rounded-card bg-card px-4 py-3 sm:flex-nowrap sm:px-5">
      <CompanyFace company={company} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-xl font-extrabold">{company.name}</p>
        {guestCount !== undefined && (
          <p className="text-sm text-text-2">{`${guestCount} ${guestCount === 1 ? 'guest' : 'guests'}`}</p>
        )}
      </div>
      {/* Every row has an Edit and a Delete, so each one's name says which company it is for. */}
      <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto">
        <Button
          variant="quiet"
          size="small"
          icon={<Pencil aria-hidden="true" className="size-4" />}
          aria-label={`Edit ${company.name}`}
          onClick={onEdit}
        >
          Edit
        </Button>
        <Button
          variant="danger-quiet"
          size="small"
          icon={<Trash aria-hidden="true" className="size-4" />}
          aria-label={`Delete ${company.name}`}
          onClick={() => setConfirming(true)}
        >
          Delete
        </Button>
      </div>

      {confirming && (
        <ConfirmDialog
          kind="delete"
          question={`Delete ${company.name}?`}
          detail="Its guests stay, with no company, and it comes off every event it's a partner on."
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          pending={deletion.isPending}
          error={deletion.isError ? messageFor(deletion.error) : null}
          onConfirm={() => deletion.mutate(company, { onSuccess: stopConfirming })}
          onCancel={stopConfirming}
        />
      )}
    </li>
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
