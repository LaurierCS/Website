/**
 * A company's logo filling a white circle with a dashed ring in its colour, as a picked speaker's face shows it on
 * the site, or its initial when it has no logo yet. The colour is the company's data, so it is set inline.
 */
import type { Company } from '../../types/company';

export function CompanyFace({ company }: { company: Pick<Company, 'name' | 'colour' | 'logoUrl'> }) {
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
