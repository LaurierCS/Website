/** Ordered speaker and host editor for an existing event. */
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useEventHosts, useSaveHosts } from '../../hooks/useEventHosts';
import { useGuests } from '../../hooks/useGuests';
import { useTeam } from '../../hooks/useTeam';
import { PATHS } from '../../paths';
import type { HostCard, HostFields } from '../../types/event-host';
import { FIELD_INPUT } from '../ui/field-styles';
import { SearchField } from '../ui/SearchField';
import { Tag } from '../ui/Tag';
import { ExtraPanel } from './ExtraPanel';
import { PanelSaveBar } from './PanelSaveBar';

export function EventHostsPanel({ eventId }: { eventId: string }) {
  const hosts = useEventHosts(eventId); const save = useSaveHosts(eventId); const guests = useGuests(); const team = useTeam();
  return <ExtraPanel title="Speakers and hosts" intro="Guests are shown as speakers on the site; team hosts are saved for a future site update." query={hosts}>
    {(saved) => <HostsEditor key={hosts.dataUpdatedAt} saved={saved} save={save} guests={guests.data ?? []} team={team.data ?? []} />}
  </ExtraPanel>;
}
type Person = { id: string; name: string; pictureUrl: string | null; title?: string | null; role?: string | null; isPublic?: boolean };
function HostsEditor({ saved, save, guests, team }: { saved: readonly HostCard[]; save: ReturnType<typeof useSaveHosts>; guests: readonly Person[]; team: readonly Person[] }) {
  const [rows, setRows] = useState<readonly HostCard[]>(saved); const [changed, setChanged] = useState(false); const [query, setQuery] = useState('');
  const ids = new Set(rows.map((row) => `${row.kind}:${row.personId}`)); const term = query.trim().toLocaleLowerCase();
  const visibleGuests = guests.filter((person) => !ids.has(`guest:${person.id}`) && person.name.toLocaleLowerCase().includes(term));
  const visibleTeam = team.filter((person) => !ids.has(`team:${person.id}`) && person.name.toLocaleLowerCase().includes(term));
  function change(next: readonly HostCard[]) { setRows(next); setChanged(true); }
  function move(index: number, by: -1 | 1) { const next = [...rows]; const [row] = next.splice(index, 1); if (row) next.splice(index + by, 0, row); change(next); }
  function add(kind: 'team' | 'guest', person: Person) { change([...rows, { id: crypto.randomUUID(), eventId: '', sortOrder: rows.length, kind, personId: person.id, name: person.name, subtitle: kind === 'team' ? person.role ?? null : person.title ?? null, pictureUrl: person.pictureUrl, company: null, isPublic: kind === 'team' ? person.isPublic === true : true }]); setQuery(''); }
  const fields = (): readonly HostFields[] => rows.map((row) => row.kind === 'team' ? { kind: 'team', teamId: row.personId } : { kind: 'guest', guestId: row.personId });
  return <>
    {rows.length === 0 ? <p className="mb-4 text-text-2">No speakers or hosts yet. Add guests here, or from their guest page.</p> : <ol className="mb-5 grid gap-2">{rows.map((host, index) => <HostRow key={host.id} host={host} index={index} total={rows.length} onMove={move} onRemove={() => change(rows.filter((row) => row.id !== host.id))} />)}</ol>}
    <div className="rounded-field border-2 border-dashed border-line p-4"><SearchField label="Add a speaker or host" placeholder="Search guests or team members" value={query} onChange={setQuery} /><PickerGroup title="Guests" people={visibleGuests} onPick={(person) => add('guest', person)} /><PickerGroup title="Team members" people={visibleTeam} onPick={(person) => add('team', person)} /><p className="mt-3 text-sm text-text-2"><Link to={PATHS.newGuest} className="font-bold text-sky underline-offset-4 hover:underline">Add a new guest</Link></p></div>
    <PanelSaveBar label="Save speakers and hosts" changed={changed} pending={save.isPending} saved={save.isSuccess} error={save.error} onSave={() => save.mutate(fields(), { onSuccess: () => setChanged(false) })} />
  </>;
}
function PickerGroup({ title, people, onPick }: { title: string; people: readonly Person[]; onPick: (person: Person) => void }) { return <section className="mt-4" aria-label={title}><h4 className="font-display font-bold text-white">{title}</h4>{people.length === 0 ? <p className="mt-1 text-sm text-text-2">No people found.</p> : <ul className="mt-2 grid gap-1">{people.map((person) => <li key={person.id}><button type="button" onClick={() => onPick(person)} className={`${FIELD_INPUT} text-left hover:border-muted`}>{person.name}</button></li>)}</ul>}</section>; }
function HostRow({ host, index, total, onMove, onRemove }: { host: HostCard; index: number; total: number; onMove: (index: number, by: -1 | 1) => void; onRemove: () => void }) { return <li className="flex items-center gap-3 rounded-field border-2 border-line bg-deep p-2"><Face host={host} /><div className="min-w-0 flex-1"><p className="font-display font-bold text-white">{host.name}</p>{host.subtitle && <p className="text-sm text-text-2">{host.subtitle}</p>}{host.kind === 'team' && <p className="text-xs text-orange">Not shown on the site yet{!host.isPublic && '; hidden from the site'}.</p>}</div>{host.kind === 'guest' && host.company && <span title={host.company.name} className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full" style={{ backgroundColor: host.company.colour }}>{host.company.logoUrl ? <img src={host.company.logoUrl} alt="" className="size-full object-contain" /> : <span aria-hidden="true" className="text-xs font-bold text-white">{host.company.name.charAt(0)}</span>}</span>}<Tag tone="muted">{host.kind === 'team' ? 'Team' : 'Guest'}</Tag><div className="flex shrink-0"><button type="button" aria-label={`Move ${host.name} up`} disabled={index === 0} onClick={() => onMove(index, -1)} className="grid size-10 place-items-center disabled:opacity-40"><ArrowUp className="size-4" /></button><button type="button" aria-label={`Move ${host.name} down`} disabled={index === total - 1} onClick={() => onMove(index, 1)} className="grid size-10 place-items-center disabled:opacity-40"><ArrowDown className="size-4" /></button><button type="button" aria-label={`Remove ${host.name}`} onClick={onRemove} className="grid size-10 place-items-center text-danger-soft"><X className="size-4" /></button></div></li>; }
function Face({ host }: { host: HostCard }) { return host.pictureUrl ? <img src={host.pictureUrl} alt="" className="size-12 rounded-field object-cover" /> : <span aria-hidden="true" className="grid size-12 place-items-center rounded-field bg-pink font-display font-bold text-ink">{host.name.charAt(0)}</span>; }
