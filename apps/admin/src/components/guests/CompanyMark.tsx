/**
 * A company's name beside a dot in its own brand colour, or "No company" when there isn't one. The colour is
 * the company's data from Supabase, so it is set inline rather than from a token.
 */
import type { CompanyBadge } from "../../types/company";

/** The company fields this small mark needs, whether it comes from the guest book or another list. */
type MarkCompany = Pick<CompanyBadge, "name" | "colour">;

export function CompanyMark({ company }: { company: MarkCompany | null }) {
  if (!company) return <span className="text-text-2">No company</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span
        aria-hidden="true"
        style={{ backgroundColor: company.colour }}
        className="size-2.5 shrink-0 rounded-full ring-1 ring-white/30"
      />
      <span className="truncate">{company.name}</span>
    </span>
  );
}
