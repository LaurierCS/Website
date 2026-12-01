/**
 * The event's speakers and hosts, in the order the site shows them: moved up or down, taken off, or added from the
 * guests and the team, then saved as a whole. Their own details (title, company, headshot) are edited on their
 * guest or team page; a guest's Speaks at changes the same list. The site's speaker cards show guests only for now,
 * so a team member on the list is saved but not shown there, and the panel says so when one is on it.
 */
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useEventHosts, useSaveHosts } from '../../hooks/useEventHosts';
import type { EventHost } from '../../types/event-host';
import { Button } from '../ui/Button';
import { ExtraPanel } from './ExtraPanel';
import { PanelSaveBar } from './PanelSaveBar';
import { SpeakerPicker } from './SpeakerPicker';
import { SpeakerRow } from './SpeakerRow';

export function EventSpeakersPanel({ eventId }: { eventId: string }) {
  const hosts = useEventHosts(eventId);
  // Here rather than in the editor, which starts over from each fresh load, so "Saved." outlives the reload.
  const save = useSaveHosts(eventId);
  return (
    <ExtraPanel title="Speakers" intro="Who speaks at this event, in the order the site shows them. Their own details are on their guest page." query={hosts}>
      {(saved) => <SpeakersEditor key={hosts.dataUpdatedAt} save={save} saved={saved} />}
    </ExtraPanel>
  );
}

const sameHost = (a: EventHost, b: EventHost) => a.kind === b.kind && a.personId === b.personId;

type SpeakersEditorProps = { save: ReturnType<typeof useSaveHosts>; saved: readonly EventHost[] };

function SpeakersEditor({ save, saved }: SpeakersEditorProps) {
  const [hosts, setHosts] = useState<readonly EventHost[]>(saved);
  const [changed, setChanged] = useState(false);
  const [picking, setPicking] = useState(false);
  // The speaker just moved, lit up until the list is saved, so it's easy to follow where they went.
  const [moved, setMoved] = useState<EventHost | null>(null);

  function change(next: readonly EventHost[]) {
    setHosts(next);
    setChanged(true);
  }

  function move(index: number, by: -1 | 1) {
    const next = [...hosts];
    const [host] = next.splice(index, 1);
    if (!host) return;
    next.splice(index + by, 0, host);
    change(next);
    setMoved(host);
  }

  return (
    <>
      {hosts.some((host) => host.kind === 'team') && (
        <p className="mb-3 text-sm text-text-2">Team members are saved with the event but aren't on the site's speaker cards yet.</p>
      )}
      {hosts.length === 0 ? (
        <div className="mb-4 rounded-field border-2 border-dashed border-line px-5 py-6 text-center">
          <p className="font-display text-xl font-extrabold text-white">No speakers on this one.</p>
          <p className="mt-1 text-sm text-text-2">A review or a social usually has none. Add guests or team members if someone's speaking.</p>
        </div>
      ) : (
        <ol aria-label="Speakers, in order" className="mb-4 grid gap-2">
          {hosts.map((host, index) => (
            <SpeakerRow
              key={`${host.kind}-${host.personId}`}
              host={host}
              place={index + 1}
              count={hosts.length}
              moved={moved !== null && sameHost(moved, host)}
              onMove={(by) => move(index, by)}
              onRemove={() => change(hosts.filter((other) => !sameHost(other, host)))}
            />
          ))}
        </ol>
      )}
      {picking ? (
        <SpeakerPicker taken={hosts} onAdd={(host) => change([...hosts, host])} onDone={() => setPicking(false)} />
      ) : (
        <Button variant="quiet" size="small" icon={<UserPlus aria-hidden="true" className="size-4" />} onClick={() => setPicking(true)}>
          Add a speaker
        </Button>
      )}
      <PanelSaveBar
        label="Save speakers"
        changed={changed}
        pending={save.isPending}
        saved={save.isSuccess}
        error={save.error}
        onSave={() =>
          save.mutate(
            hosts.map(({ kind, personId }) => ({ kind, personId })),
            {
              onSuccess: () => {
                setChanged(false);
                setMoved(null);
              },
            },
          )
        }
      />
    </>
  );
}
