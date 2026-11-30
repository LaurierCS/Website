/**
 * "In collaboration with" for an event: the companies and groups it's run with, picked from Companies and saved
 * as a whole. A partner missing from the list is added on Companies first.
 */
import { X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { type Choices, choicesFrom } from '../../hooks/choices';
import { useCompanies } from '../../hooks/useCompanies';
import { useEventPartners, useSavePartners } from '../../hooks/useEventPartners';
import { PATHS } from '../../paths';
import type { Company } from '../../types/company';
import { FIELD_INPUT } from '../ui/field-styles';
import { ExtraPanel } from './ExtraPanel';
import { PanelSaveBar } from './PanelSaveBar';

export function EventPartnersPanel({ eventId }: { eventId: string }) {
  const partners = useEventPartners(eventId);
  const save = useSavePartners(eventId);
  const companies = choicesFrom(useCompanies());
  return (
    <ExtraPanel title="In collaboration with" intro="Other clubs and companies running the event with LCS. Not the speakers' employers." query={partners}>
      {(saved) => <PartnersEditor key={partners.dataUpdatedAt} save={save} saved={saved} companies={companies} />}
    </ExtraPanel>
  );
}

type PartnersEditorProps = {
  save: ReturnType<typeof useSavePartners>;
  saved: readonly string[];
  companies: Choices<Company>;
};

function PartnersEditor({ save, saved, companies }: PartnersEditorProps) {
  const [ids, setIds] = useState<readonly string[]>(saved);
  const [changed, setChanged] = useState(false);
  const known = typeof companies === 'string' ? [] : companies;
  const byId = new Map(known.map((company) => [company.id, company]));
  const left = known.filter((company) => !ids.includes(company.id));

  function change(next: readonly string[]) {
    setIds(next);
    setChanged(true);
  }

  return (
    <>
      {ids.length === 0 ? (
        <p className="mb-3 text-text-2">Just LCS. The site leaves "In collaboration with" out.</p>
      ) : (
        <ul className="mb-4 flex flex-wrap gap-2">
          {ids.map((id) => {
            const company = byId.get(id);
            const name = company?.name ?? 'A company';
            return (
              <li key={id} className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-deep pr-1 pl-4 font-display font-bold">
                <span aria-hidden="true" className="size-3 rounded-full" style={{ backgroundColor: company?.colour }} />
                {name}
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  onClick={() => change(ids.filter((other) => other !== id))}
                  className="grid size-9 place-items-center rounded-full text-text-2 transition-colors duration-150 hover:bg-card hover:text-white"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <label htmlFor="event-partner-add" className="font-display text-base font-bold text-white">
        Add a partner
      </label>
      <select
        id="event-partner-add"
        value=""
        disabled={typeof companies === 'string'}
        onChange={(event) => change([...ids, event.target.value])}
        className={`${FIELD_INPUT} mt-2`}
      >
        <option value="">
          {companies === 'loading' ? 'Loading companies…' : companies === 'failed' ? "Companies couldn't be loaded" : 'Pick a company or club'}
        </option>
        {left.map((company) => (
          <option key={company.id} value={company.id}>
            {company.name}
          </option>
        ))}
      </select>
      <p className="mt-2 text-sm text-text-2">
        Not in the list?{' '}
        <Link to={PATHS.companies} className="font-bold text-sky underline-offset-4 hover:underline">
          Add it on Companies
        </Link>
        .
      </p>
      <PanelSaveBar
        label="Save partners"
        changed={changed}
        pending={save.isPending}
        saved={save.isSuccess}
        error={save.error}
        onSave={() => save.mutate(ids, { onSuccess: () => setChanged(false) })}
      />
    </>
  );
}
