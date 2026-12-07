/**
 * The sticky note card on the Home page: up to three short to-do lines for the note on the site's desktop, with a
 * preview of the note beside them. A line saves when you leave its field, like the rest of the page; empty lines
 * are left off the note, and the ones under them move up.
 */
import { useState } from 'react';
import { useSetStickyLines } from '../../hooks/useHomeSettings';
import { messageFor } from '../../lib/server/errors';
import { STICKY_LINE_MAX, STICKY_LINES_MAX } from '../../types/home-settings';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';

/** The lines as the note shows them: trimmed, with the empty ones left out. */
const noteLines = (fields: readonly string[]) => fields.map((line) => line.trim()).filter(Boolean);

const sameLines = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((line, index) => line === b[index]);

export function StickyNoteCard({ savedLines }: { savedLines: readonly string[] }) {
  const save = useSetStickyLines();
  const [fields, setFields] = useState(() =>
    Array.from({ length: STICKY_LINES_MAX }, (_, index) => savedLines[index] ?? ''),
  );
  const lines = noteLines(fields);

  function saveIfChanged() {
    if (!sameLines(lines, savedLines)) save.mutate(lines);
  }

  return (
    <section aria-labelledby="sticky-title" className="grid content-start gap-5 rounded-card bg-slate px-5 py-5 sm:px-7 sm:py-6.5">
      <div className="grid gap-1">
        <h2 id="sticky-title" className="text-2xl font-extrabold">
          Sticky note
        </h2>
        <p className="text-sm text-text-2">The to-do note on the desktop. Up to three short lines.</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="grid gap-4">
          {fields.map((value, index) => (
            <FormField key={index} id={`sticky-line-${index + 1}`} label={`Line ${index + 1}`}>
              {(input) => (
                <input
                  {...input}
                  value={value}
                  maxLength={STICKY_LINE_MAX}
                  autoComplete="off"
                  className={FIELD_INPUT}
                  onChange={(event) => {
                    const text = event.target.value;
                    setFields((current) => current.map((line, at) => (at === index ? text : line)));
                  }}
                  onBlur={saveIfChanged}
                />
              )}
            </FormField>
          ))}
        </div>

        {/* The note as the desktop shows it, so the line breaks can be checked before anyone sees them. */}
        <figure
          aria-label="Preview of the note"
          className="grid w-44 content-start gap-1 justify-self-start rounded-tag bg-yellow px-3 py-3 font-display text-sm font-bold text-ink shadow-(--shadow-cutout) sm:-rotate-2"
        >
          <span className="text-xs tracking-widest uppercase">to do</span>
          {lines.length === 0 ? (
            <span className="text-ink-2">Nothing on the note.</span>
          ) : (
            lines.map((line, index) => <span key={index}>{line}</span>)
          )}
        </figure>
      </div>

      {save.isPending && (
        <p role="status" className="text-sm text-text-2">
          Saving the note…
        </p>
      )}
      {save.isSuccess && (
        <p role="status" className="text-sm text-text-2">
          Saved on the note.
        </p>
      )}
      {save.isError && (
        <p role="alert" className="text-sm font-medium text-danger-soft">
          {`${messageFor(save.error)} Leave a field again to retry.`}
        </p>
      )}
    </section>
  );
}
