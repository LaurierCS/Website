/**
 * "Last time" for an event: the earlier event it follows on from, so its page can link to that night's photos
 * and resources. Picked from the events before it, same kind first.
 */
import { useState } from 'react';
import { choicesFrom } from '../../hooks/choices';
import { useEventRelated, useSaveRelated } from '../../hooks/useEventRelated';
import { useEvents } from '../../hooks/useEvents';
import { earlierEvents } from '../../lib/form/last-time';
import { shortEventDayWithYear } from '../../lib/time/dates';
import type { Event } from '../../types/event';
import { FIELD_INPUT } from '../ui/field-styles';
import { ExtraPanel } from './ExtraPanel';
import { PanelSaveBar } from './PanelSaveBar';

export function EventLastTimePanel({ event }: { event: Event }) {
  const related = useEventRelated(event.id);
  const save = useSaveRelated(event.id);
  const events = choicesFrom(useEvents());
  return (
    <ExtraPanel title="Last time" intro="The earlier event this one follows on from. Its page links to it." query={related}>
      {(saved) => (
        <LastTimeEditor
          key={related.dataUpdatedAt}
          save={save}
          saved={saved[0]?.relatedId ?? ''}
          choices={typeof events === 'string' ? events : earlierEvents(event, events)}
        />
      )}
    </ExtraPanel>
  );
}

type LastTimeEditorProps = {
  save: ReturnType<typeof useSaveRelated>;
  /** The saved event's id, or empty for none. */
  saved: string;
  choices: readonly Event[] | 'loading' | 'failed';
};

function LastTimeEditor({ save, saved, choices }: LastTimeEditorProps) {
  const [picked, setPicked] = useState(saved);
  const loaded = typeof choices !== 'string';
  return (
    <>
      <label htmlFor="event-last-time" className="font-display text-base font-bold text-white">
        Follows on from
      </label>
      <select id="event-last-time" value={picked} disabled={!loaded} onChange={(change) => setPicked(change.target.value)} className={`${FIELD_INPUT} mt-2`}>
        <option value="">{choices === 'loading' ? 'Loading events…' : choices === 'failed' ? "Events couldn't be loaded" : 'Nothing, this is the first'}</option>
        {loaded &&
          choices.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.title} · {shortEventDayWithYear(choice.date)}
            </option>
          ))}
      </select>
      <PanelSaveBar
        label="Save last time"
        changed={picked !== saved}
        pending={save.isPending}
        saved={save.isSuccess}
        error={save.error}
        onSave={() => save.mutate(picked === '' ? [] : [picked])}
      />
    </>
  );
}
