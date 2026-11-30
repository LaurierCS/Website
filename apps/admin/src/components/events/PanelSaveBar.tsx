/**
 * The save button at the bottom of an extras panel, with what happened beside it: "Saved." after a save, or why
 * it failed. The button waits until there is something to save.
 */
import { messageFor } from '../../lib/server/errors';
import { Button } from '../ui/Button';

type PanelSaveBarProps = {
  /** What the button says, e.g. "Save topics". */
  label: string;
  changed: boolean;
  pending: boolean;
  /** Set once a save has worked, until the next change. */
  saved: boolean;
  /** Why the last save failed, or null. */
  error: unknown;
  /** Why the list can't be saved as it is, e.g. a topic with no words, or null. */
  problem?: string | null;
  onSave: () => void;
};

export function PanelSaveBar({ label, changed, pending, saved, error, problem = null, onSave }: PanelSaveBarProps) {
  const note = problem ?? (error ? messageFor(error) : saved && !changed ? 'Saved.' : null);
  return (
    <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
      <p role="status" className={`text-sm ${problem || error ? 'text-danger-soft' : 'text-text-2'}`}>
        {note}
      </p>
      <Button variant="primary" size="small" disabled={!changed || pending} onClick={onSave}>
        {pending ? 'Saving…' : label}
      </Button>
    </div>
  );
}
