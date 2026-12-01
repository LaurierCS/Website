/**
 * Adding speakers to an event: a search over the guests and the team members, in two groups, leaving out whoever
 * is already on it. Each group loads on its own and says so if it can't. Picking someone adds them to the end of
 * the list and keeps the search open for the next one; Done or Escape closes it. Someone who isn't a guest yet is
 * added on the guest page first.
 */
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useCompanies } from '../../hooks/useCompanies';
import { useGuests } from '../../hooks/useGuests';
import { useTeam } from '../../hooks/useTeam';
import { PATHS } from '../../paths';
import type { EventHost } from '../../types/event-host';
import { Button } from '../ui/Button';
import { SearchField } from '../ui/SearchField';
import { guestChoices, teamChoices } from './speaker-choices';
import { SpeakerFace } from './SpeakerFace';

type SpeakerPickerProps = {
  taken: readonly EventHost[];
  onAdd: (host: EventHost) => void;
  onDone: () => void;
};

/** A group's people once everything it needs has loaded, or why it can't show them yet. */
type GroupState = Readonly<{ status: 'loading' } | { status: 'failed' } | { status: 'ready'; hosts: readonly EventHost[] }>;

/** What a group needs to know about each list it's built from: whether it's still loading or failed. */
type Loaded = Readonly<{ isPending: boolean; isError: boolean }>;

function groupState(queries: readonly Loaded[], hosts: () => readonly EventHost[]): GroupState {
  if (queries.some((query) => query.isError)) return { status: 'failed' };
  if (queries.some((query) => query.isPending)) return { status: 'loading' };
  return { status: 'ready', hosts: hosts() };
}

export function SpeakerPicker({ taken, onAdd, onDone }: SpeakerPickerProps) {
  const [search, setSearch] = useState('');
  const guests = useGuests();
  const companies = useCompanies();
  const team = useTeam();

  const groups = [
    {
      title: 'Guests',
      state: groupState([guests, companies], () => guestChoices(guests.data ?? [], companies.data ?? [], taken, search)),
    },
    {
      title: 'Team',
      // The site's speaker cards show guests only for now, so this says where a team member will (and won't) show.
      note: "Saved with the event, not shown on the site's speaker cards yet.",
      state: groupState([team], () => teamChoices(team.data ?? [], taken, search)),
    },
  ];

  return (
    <div
      className="grid gap-4 rounded-field border-2 border-yellow bg-deep p-4"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onDone();
      }}
    >
      <SearchField label="Add a speaker" placeholder="Search guests and the team" value={search} onChange={setSearch} />
      {groups.map((group) => (
        <ChoiceGroup key={group.title} {...group} search={search} onAdd={onAdd} />
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-2">
          Not in the list?{' '}
          <Link to={PATHS.newGuest} className="font-bold text-sky underline-offset-4 hover:underline">
            Add a new guest
          </Link>
        </p>
        <Button variant="quiet" size="small" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}

type ChoiceGroupProps = { title: string; note?: string; state: GroupState; search: string; onAdd: (host: EventHost) => void };

function ChoiceGroup({ title, note, state, search, onAdd }: ChoiceGroupProps) {
  return (
    <section aria-label={title}>
      <h4 className="font-display text-xs font-extrabold tracking-widest text-muted uppercase">{title}</h4>
      {note && <p className="mt-0.5 text-xs text-text-2">{note}</p>}
      <div className="mt-2">
        {state.status === 'loading' ? (
          <div role="status" aria-label={`Loading ${title.toLowerCase()}`} className="h-14 animate-pulse rounded-field bg-card motion-reduce:animate-none" />
        ) : state.status === 'failed' ? (
          <p role="alert" className="text-sm text-text-2">
            {`${title} couldn't be loaded. Check your connection and try again.`}
          </p>
        ) : state.hosts.length === 0 ? (
          <p className="text-sm text-text-2">{search.trim() ? 'No one by that name.' : 'Everyone is on the event already.'}</p>
        ) : (
          <ul className="grid max-h-72 gap-1 overflow-y-auto">
            {state.hosts.map((host) => (
              <li key={`${host.kind}-${host.personId}`}>
                <button
                  type="button"
                  aria-label={`Add ${host.name}`}
                  onClick={() => onAdd(host)}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-field px-2.5 py-2 text-left transition-colors duration-150 hover:bg-card"
                >
                  <SpeakerFace host={host} size="choice" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-base font-bold text-white">{host.name}</span>
                    {host.subtitle && <span className="block truncate text-xs text-text-2">{host.subtitle}</span>}
                  </span>
                  <Plus aria-hidden="true" className="size-4.5 shrink-0 text-yellow" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
