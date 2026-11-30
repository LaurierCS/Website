/** "Speakers and hosts" for an event, held locally until the exec saves. */
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { type Choices, choicesFrom } from '../../hooks/choices';
import { useCompanies } from '../../hooks/useCompanies';
import { useEventHosts, useSaveHosts } from '../../hooks/useEventHosts';
import { useGuests } from '../../hooks/useGuests';
import { useTeam } from '../../hooks/useTeam';
import { PATHS } from '../../paths';
import type { Company } from '../../types/company';
import type { Guest } from '../../types/guest';
import type { HostCard, HostFields } from '../../types/event-host';
import type { TeamMember } from '../../types/team';
import { CompanyMark } from '../guests/CompanyMark';
import { FIELD_INPUT } from '../ui/field-styles';
import { SearchField } from '../ui/SearchField';
import { Tag } from '../ui/Tag';
import { ExtraPanel } from './ExtraPanel';
import { PanelSaveBar } from './PanelSaveBar';

const ACTION_BUTTON =
  'grid size-10 place-items-center rounded-full transition-colors hover:bg-slate disabled:opacity-40';

/** Loads an event's hosts and the people who can be added to it. */
export function EventHostsPanel({ eventId }: { eventId: string }) {
  const hosts = useEventHosts(eventId);
  const save = useSaveHosts(eventId);
  const guests = choicesFrom(useGuests());
  const team = choicesFrom(useTeam());
  const companies = choicesFrom(useCompanies());

  return (
    <ExtraPanel
      title="Speakers and hosts"
      intro="Guests are shown as speakers on the site; team hosts are saved for a future site update."
      query={hosts}
    >
      {(saved) => (
        <HostsEditor
          key={hosts.dataUpdatedAt}
          saved={saved}
          save={save}
          guests={guests}
          team={team}
          companies={companies}
        />
      )}
    </ExtraPanel>
  );
}

type HostsEditorProps = {
  saved: readonly HostCard[];
  save: ReturnType<typeof useSaveHosts>;
  guests: Choices<Guest>;
  team: Choices<TeamMember>;
  companies: Choices<Company>;
};

function HostsEditor({
  saved,
  save,
  guests,
  team,
  companies,
}: HostsEditorProps) {
  const [rows, setRows] = useState<readonly HostCard[]>(saved);
  const [changed, setChanged] = useState(false);
  const [query, setQuery] = useState('');
  const companyById = new Map(
    (typeof companies === 'string' ? [] : companies).map((company) => [
      company.id,
      company,
    ]),
  );

  function change(next: readonly HostCard[]) {
    setRows(next);
    setChanged(true);
  }
  function move(index: number, by: -1 | 1) {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    if (row) next.splice(index + by, 0, row);
    change(next);
  }
  function addGuest(guest: Guest) {
    change([
      ...rows,
      guestHostCard(guest, companyById.get(guest.companyId ?? ''), rows.length),
    ]);
    setQuery('');
  }
  function addTeamMember(member: TeamMember) {
    change([...rows, teamHostCard(member, rows.length)]);
    setQuery('');
  }

  return (
    <>
      <HostList
        rows={rows}
        onMove={move}
        onRemove={(id) => change(rows.filter((row) => row.id !== id))}
      />
      <HostPicker
        query={query}
        guests={guests}
        team={team}
        rows={rows}
        onQueryChange={setQuery}
        onPickGuest={addGuest}
        onPickTeam={addTeamMember}
      />
      <PanelSaveBar
        label="Save speakers and hosts"
        changed={changed}
        pending={save.isPending}
        saved={save.isSuccess}
        error={save.error}
        onSave={() =>
          save.mutate(rows.map(toHostFields), {
            onSuccess: () => setChanged(false),
          })
        }
      />
    </>
  );
}

function HostList({
  rows,
  onMove,
  onRemove,
}: {
  rows: readonly HostCard[];
  onMove: (index: number, by: -1 | 1) => void;
  onRemove: (id: string) => void;
}) {
  if (rows.length === 0)
    return (
      <p className="mb-4 text-text-2">
        No speakers or hosts yet. Add guests here, or from their guest page.
      </p>
    );
  return (
    <ol className="mb-5 grid gap-2">
      {rows.map((host, index) => (
        <HostRow
          key={host.id}
          host={host}
          index={index}
          total={rows.length}
          onMove={onMove}
          onRemove={() => onRemove(host.id)}
        />
      ))}
    </ol>
  );
}

function HostPicker({
  query,
  guests,
  team,
  rows,
  onQueryChange,
  onPickGuest,
  onPickTeam,
}: {
  query: string;
  guests: Choices<Guest>;
  team: Choices<TeamMember>;
  rows: readonly HostCard[];
  onQueryChange: (query: string) => void;
  onPickGuest: (guest: Guest) => void;
  onPickTeam: (member: TeamMember) => void;
}) {
  const added = new Set(rows.map((row) => `${row.kind}:${row.personId}`));
  return (
    <div className="rounded-field border-2 border-dashed border-line p-4">
      <SearchField
        label="Add a speaker or host"
        placeholder="Search guests or team members"
        value={query}
        onChange={onQueryChange}
      />
      <PickerGroup
        title="Guests"
        query={query}
        choices={choicesToAdd(guests, "guest", added, query)}
        onPick={onPickGuest}
      />
      <PickerGroup
        title="Team members"
        query={query}
        choices={choicesToAdd(team, "team", added, query)}
        onPick={onPickTeam}
      />
      <p className="mt-3 text-sm text-text-2">
        <Link
          to={PATHS.newGuest}
          className="font-bold text-sky underline-offset-4 hover:underline"
        >
          Add a new guest
        </Link>
      </p>
    </div>
  );
}

function PickerGroup<T extends { id: string; name: string }>({
  title,
  query,
  choices,
  onPick,
}: {
  title: string;
  query: string;
  choices: Choices<T>;
  onPick: (person: T) => void;
}) {
  const message = pickerMessage(title, query, choices);
  const people = typeof choices === 'string' ? null : choices;
  return (
    <section className="mt-4" aria-label={title}>
      <h4 className="font-display font-bold text-white">{title}</h4>
      {message ? (
        <p className="mt-1 text-sm text-text-2">{message}</p>
      ) : (
        <ul className="mt-2 grid gap-1">
          {people?.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => onPick(person)}
                className={`${FIELD_INPUT} text-left hover:border-muted`}
              >
                {person.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function HostRow({
  host,
  index,
  total,
  onMove,
  onRemove,
}: {
  host: HostCard;
  index: number;
  total: number;
  onMove: (index: number, by: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-center gap-3 rounded-field border-2 border-line bg-deep p-2">
      <HostFace host={host} />
      <div className="min-w-0 flex-1">
        <p className="font-display font-bold text-white">{host.name}</p>
        {host.subtitle && (
          <p className="text-sm text-text-2">{host.subtitle}</p>
        )}
        {host.kind === 'team' && (
          <p className="text-xs text-orange">
            Not shown on the site yet
            {!host.isPublic && '; hidden from the site'}.
          </p>
        )}
      </div>
      {host.kind === 'guest' && <CompanyMark company={host.company} />}
      <Tag tone="muted">{host.kind === 'team' ? 'Team' : 'Guest'}</Tag>
      <div className="flex shrink-0">
        <button
          type="button"
          aria-label={`Move ${host.name} up`}
          disabled={index === 0}
          onClick={() => onMove(index, -1)}
          className={ACTION_BUTTON}
        >
          <ArrowUp aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          aria-label={`Move ${host.name} down`}
          disabled={index === total - 1}
          onClick={() => onMove(index, 1)}
          className={ACTION_BUTTON}
        >
          <ArrowDown aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          aria-label={`Remove ${host.name}`}
          onClick={onRemove}
          className={`${ACTION_BUTTON} text-danger-soft`}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </li>
  );
}

/** Their photo, or one initial so a missing photo does not leave a blank gap. */
function HostFace({ host }: { host: HostCard }) {
  return host.pictureUrl ? (
    <img
      src={host.pictureUrl}
      alt=""
      className="size-12 rounded-field object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className="grid size-12 place-items-center rounded-field bg-pink font-display font-bold text-ink"
    >
      {host.name.charAt(0)}
    </span>
  );
}

/** Removes saved people from a searched list, without presenting a full directory first. */
function choicesToAdd<T extends { id: string; name: string }>(
  choices: Choices<T>,
  kind: 'guest' | 'team',
  added: ReadonlySet<string>,
  query: string,
): Choices<T> {
  if (typeof choices === 'string' || !query.trim()) return choices;
  const term = query.trim().toLocaleLowerCase();
  return choices.filter(
    (person) =>
      !added.has(`${kind}:${person.id}`) &&
      person.name.toLocaleLowerCase().includes(term),
  );
}

/** Explains the current picker state. */
function pickerMessage<T>(
  title: string,
  query: string,
  choices: Choices<T>,
): string | null {
  if (!query.trim()) return 'Start typing to search.';
  if (choices === 'loading') return `Loading ${title.toLocaleLowerCase()}…`;
  if (choices === 'failed') return `${title} couldn't be loaded.`;
  return choices.length === 0 ? `No ${title.toLocaleLowerCase()} found.` : null;
}

/** Builds a draft guest row with the company details it will have after the joined read reloads. */
function guestHostCard(
  guest: Guest,
  company: Company | undefined,
  sortOrder: number,
): HostCard {
  return {
    id: crypto.randomUUID(),
    eventId: '',
    sortOrder,
    kind: 'guest',
    personId: guest.id,
    name: guest.name,
    subtitle: guest.title,
    pictureUrl: guest.pictureUrl,
    company: company
      ? { name: company.name, colour: company.colour, logoUrl: company.logoUrl }
      : null,
    isPublic: true,
  };
}

/** Builds a draft team row. Team members are recorded for now, not rendered on the site. */
function teamHostCard(member: TeamMember, sortOrder: number): HostCard {
  return {
    id: crypto.randomUUID(),
    eventId: '',
    sortOrder,
    kind: 'team',
    personId: member.id,
    name: member.name,
    subtitle: member.role,
    pictureUrl: member.pictureUrl,
    company: null,
    isPublic: member.isPublic,
  };
}

/** Turns display rows back into the small list the save function stores. */
function toHostFields(host: HostCard): HostFields {
  return host.kind === 'team'
    ? { kind: 'team', teamId: host.personId }
    : { kind: 'guest', guestId: host.personId };
}
