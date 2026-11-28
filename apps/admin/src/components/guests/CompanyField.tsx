/**
 * Choosing the company a guest works at: the companies already saved, or "No company", with the chosen one's
 * colour beside the list. A company that isn't there yet is added on Companies, which the field links to.
 */
import { Building2 } from 'lucide-react';
import { useCompanies } from '../../hooks/useCompanies';
import { PATHS } from '../../paths';
import { ButtonLink } from '../ui/ButtonLink';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';

// The list's empty choice says why there's nothing else to pick while the companies aren't there.
const EMPTY_CHOICE = { pending: 'Loading companies…', error: "Companies couldn't be loaded", success: 'No company' } as const;

type CompanyFieldProps = {
  /** The chosen company's id, or empty for none. */
  value: string;
  onChange: (companyId: string) => void;
};

export function CompanyField({ value, onChange }: CompanyFieldProps) {
  const companies = useCompanies();
  const chosen = companies.data?.find((company) => company.id === value);

  return (
    <div className="grid gap-2">
      <FormField id="guest-company" label="Company" hint="Shown under their name on the site.">
        {(input) => (
          <div className="relative">
            <span
              aria-hidden="true"
              style={chosen ? { backgroundColor: chosen.colour } : undefined}
              className={`pointer-events-none absolute top-1/2 left-4 size-3 -translate-y-1/2 rounded-full ${
                chosen ? 'ring-1 ring-white/30' : 'border-2 border-text-2'
              }`}
            />
            <select
              {...input}
              className={`${FIELD_INPUT} pl-11`}
              value={value}
              disabled={companies.status !== 'success'}
              onChange={(pick) => onChange(pick.target.value)}
            >
              <option value="">{EMPTY_CHOICE[companies.status]}</option>
              {companies.data?.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </FormField>
      <ButtonLink
        to={PATHS.companies}
        variant="quiet"
        size="small"
        className="w-fit"
        icon={<Building2 aria-hidden="true" className="size-4" />}
      >
        Manage companies
      </ButtonLink>
    </div>
  );
}
