/**
 * "What's in store" for an event: a list of points (what a talk covers, what a review goes over, what's planned at a
 * social), each a line of text with an icon, put in order with the
 * arrows and saved as a whole.
 */
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useEventTopics, useSaveTopics } from '../../hooks/useEventTopics';
import { type EventTopic, EventTopicSchema, type TopicFields } from '../../types/event-topic';
import { Button } from '../ui/Button';
import { FIELD_INPUT } from '../ui/field-styles';
import { ExtraPanel } from './ExtraPanel';
import { IconPicker } from './IconPicker';
import { PanelSaveBar } from './PanelSaveBar';
import { TopicIcon } from './TopicIcon';

export function EventTopicsPanel({ eventId }: { eventId: string }) {
  const topics = useEventTopics(eventId);
  // Here rather than in the editor, which starts over from each fresh load, so "Saved." outlives the reload.
  const save = useSaveTopics(eventId);
  return (
    <ExtraPanel
      title="What's in store"
      intro="A few lines on what this event has in store, each with an icon: what a talk covers, what a review goes over, what's planned at a social. The site's heading changes with the kind of event."
      query={topics}
    >
      {(saved) => <TopicsEditor key={topics.dataUpdatedAt} save={save} saved={saved} />}
    </ExtraPanel>
  );
}

/** A topic being edited. `key` tells rows apart while they move, before a new one has an id. */
type TopicRow = TopicFields & { key: string };

const ICON_BUTTON = 'grid size-11 shrink-0 place-items-center rounded-field border-2 border-line text-text-2 transition-[color,border-color,transform] duration-150 hover:border-muted hover:text-white active:scale-97 disabled:opacity-40 disabled:hover:border-line';

type TopicsEditorProps = { save: ReturnType<typeof useSaveTopics>; saved: readonly EventTopic[] };

function TopicsEditor({ save, saved }: TopicsEditorProps) {
  const [rows, setRows] = useState<readonly TopicRow[]>(() => saved.map(({ id, text, icon }) => ({ key: id, id, text, icon })));
  const [picking, setPicking] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const picked = rows.find((row) => row.key === picking);
  const problem = rows.map((row) => EventTopicSchema.shape.text.safeParse(row.text).error?.issues[0]?.message).find(Boolean) ?? null;

  function change(next: readonly TopicRow[]) {
    setRows(next);
    setChanged(true);
  }
  const update = (key: string, patch: Partial<TopicFields>) => change(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  function move(index: number, by: -1 | 1) {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    if (row) next.splice(index + by, 0, row);
    change(next);
  }

  return (
    <>
      {rows.length === 0 && <p className="mb-3 text-text-2">No topics yet. The site leaves this section out until there is one.</p>}
      <ol className="grid gap-2">
        {rows.map((row, index) => (
          <li key={row.key} className="flex items-center gap-2">
            <button type="button" aria-label={`Change the icon of topic ${index + 1}`} onClick={() => setPicking(row.key)} className={ICON_BUTTON}>
              <TopicIcon name={row.icon} className="size-5" />
            </button>
            <input
              aria-label={`Topic ${index + 1}`}
              value={row.text}
              onChange={(event) => update(row.key, { text: event.target.value })}
              className={FIELD_INPUT}
              placeholder="e.g. Breaking into the tech industry, Linked lists, Hot chocolate"
            />
            <button type="button" aria-label={`Move topic ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)} className={ICON_BUTTON}>
              <ArrowUp aria-hidden="true" className="size-4.5" />
            </button>
            <button type="button" aria-label={`Move topic ${index + 1} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)} className={ICON_BUTTON}>
              <ArrowDown aria-hidden="true" className="size-4.5" />
            </button>
            <button type="button" aria-label={`Remove topic ${index + 1}`} onClick={() => change(rows.filter((other) => other.key !== row.key))} className={ICON_BUTTON}>
              <X aria-hidden="true" className="size-4.5" />
            </button>
          </li>
        ))}
      </ol>
      <Button variant="quiet" size="small" className="mt-3" onClick={() => change([...rows, { key: crypto.randomUUID(), id: null, text: '', icon: null }])}>
        <Plus aria-hidden="true" className="size-4.5" />
        Add a topic
      </Button>
      <PanelSaveBar
        label="Save topics"
        changed={changed}
        pending={save.isPending}
        saved={save.isSuccess}
        error={save.error}
        problem={changed ? problem : null}
        onSave={() => {
          if (problem) return;
          save.mutate(rows.map(({ id, text, icon }) => ({ id, text, icon })), { onSuccess: () => setChanged(false) });
        }}
      />
      {picked && (
        <IconPicker
          topic={picked.text}
          current={picked.icon}
          onPick={(icon) => {
            update(picked.key, { icon });
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  );
}
