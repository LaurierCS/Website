/**
 * Importing people onto an event's door list from a CSV file, as a print order like the other imports: an
 * earlier export, or a Google Form's responses when the event used a form. People are matched by email, so
 * anyone already on the list is skipped rather than changed, and every other column a form adds is kept as an
 * answer. Nothing is saved until Import is pressed, and a file with any problem comes back with the problems by row.
 */
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useImportAttendance } from '../../hooks/useAttendance';
import { type AttendanceImportPlan, type ImportedRow, planAttendanceImportFile } from '../../lib/csv/attendance-csv';
import { messageFor } from '../../lib/server/errors';
import type { Attendee } from '../../types/attendance';
import { Button } from '../ui/Button';
import { ButtonLink } from '../ui/ButtonLink';
import { CsvFilePicker } from '../ui/CsvFilePicker';
import { ErrorBanner } from '../ui/ErrorBanner';
import { countOf, rowAnchor } from '../ui/import-view';
import { OrderLines } from '../ui/OrderLines';
import { OrderRule } from '../ui/OrderRule';
import { OrderTotal } from '../ui/OrderTotal';
import { PrintOrder } from '../ui/PrintOrder';
import { SentBackOrder } from '../ui/SentBackOrder';

const PEOPLE = { one: 'person', many: 'people' } as const;

// The same counter as the other imports: the order beside the people on a wide screen, above them otherwise.
const COUNTER = 'grid gap-8 xl:grid-cols-[22rem_minmax(0,1fr)] xl:items-start';

type AttendanceImportProps = {
  eventId: string;
  /** Everyone on the list now, which the file is checked against. */
  saved: readonly Attendee[];
  /** The Check-in tab, for the way back once it's imported. */
  back: Readonly<{ to: string; section: string }>;
};

type Checked = Readonly<{ fileName: string; plan: AttendanceImportPlan }>;

export function AttendanceImport({ eventId, saved, back }: AttendanceImportProps) {
  const [checked, setChecked] = useState<Checked | null>(null);
  const saver = useImportAttendance(eventId);
  const importing = saver.isPending;

  async function check(file: File) {
    saver.reset();
    setChecked({ fileName: file.name, plan: await planAttendanceImportFile(file, saved) });
  }
  const picker = (label: string, variant: 'primary' | 'ghost') => (
    // `check` turns every outcome into a plan to show, so there is nothing left to handle here.
    <CsvFilePicker label={label} variant={variant} disabled={importing} onPick={(file) => void check(file)} />
  );

  if (checked === null) {
    return (
      <div className="grid justify-items-start gap-4">
        <p className="max-w-prose text-text-2">
          Use a file exported from the door list, or a Google Form's responses (in Google Forms: Responses, then
          Download responses). It needs first name, last name and email columns; every other column is kept as an
          answer. Anyone already on the list is skipped, and nothing is saved until you press Import.
        </p>
        {picker('Choose a CSV file', 'primary')}
      </div>
    );
  }

  const { fileName, plan } = checked;
  if (plan.status === 'problems') {
    return (
      <div className={COUNTER}>
        <SentBackOrder
          fileName={fileName}
          problems={plan.problems}
          picker={picker('Choose the file again', 'primary')}
        />
      </div>
    );
  }

  const skippedLine = plan.skipped > 0 && (
    <p className="text-sm text-ink-2">{countOf(plan.skipped, PEOPLE)} already on the list, so skipped</p>
  );

  if (plan.added.length === 0) {
    return (
      <div className={COUNTER}>
        <PrintOrder fileName={fileName}>
          <p className="text-sm">Everyone in this file is already on the list, so there is nothing to print.</p>
          {picker('Choose another file', 'ghost')}
        </PrintOrder>
      </div>
    );
  }

  const lines = plan.added.map((person) => ({
    rowNumber: person.rowNumber,
    name: `${person.firstName} ${person.lastName}`,
    kind: 'new' as const,
    items: [],
    href: `#${rowAnchor(person.rowNumber)}`,
  }));
  const toAdd = countOf(plan.added.length, PEOPLE);

  return (
    <div className={`${COUNTER} max-xl:pb-24`}>
      <PrintOrder fileName={fileName}>
        <OrderLines lines={lines} unchanged={0} />
        {skippedLine}
        <OrderRule />
        <OrderTotal label="To add" value={toAdd} />
        {saver.isSuccess ? (
          <div role="status" className="grid gap-3">
            <p className="flex items-start gap-2 font-display text-lg font-extrabold">
              <Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-blue-ink" strokeWidth={3} />
              {/* The database's count: someone may have checked in themselves since the file was checked. */}
              Added {countOf(saver.data.added, PEOPLE)} to the list.
            </p>
            <ButtonLink to={back.to} variant="primary" size="small">
              Back to {back.section}
            </ButtonLink>
            {picker('Import another file', 'ghost')}
          </div>
        ) : (
          <>
            {saver.isError && (
              <ErrorBanner title={messageFor(saver.error)} body="Check your connection, then press Import again." />
            )}
            {/* With the order on top, Import stays in reach at the bottom of the screen while the people scroll. */}
            <div className="grid gap-3 max-xl:fixed max-xl:inset-x-0 max-xl:bottom-0 max-xl:z-10 max-xl:grid-cols-[minmax(0,1fr)_auto] max-xl:items-center max-xl:border-t max-xl:border-line max-xl:bg-deep max-xl:px-4 max-xl:py-3">
              <p className="font-display font-extrabold text-white xl:hidden">{toAdd} to add</p>
              <Button variant="primary" size="small" disabled={importing} onClick={() => saver.mutate(plan.added)}>
                {importing ? 'Importing…' : `Import ${toAdd}`}
              </Button>
            </div>
            {picker('Choose another file', 'ghost')}
            <p className="text-center text-xs text-ink-2">Nothing is saved until you press Import.</p>
          </>
        )}
      </PrintOrder>

      <section aria-label={saver.isSuccess ? 'Who was added' : 'Who the import will add'} className="grid gap-3">
        <h2 className="font-display text-xs font-bold tracking-widest text-text-2 uppercase">Out of the press</h2>
        <ul className="grid gap-3">
          {plan.added.map((person) => (
            <ImportedPerson key={person.rowNumber} person={person} />
          ))}
        </ul>
      </section>
    </div>
  );
}

/** One person the file adds, with every answer the form gave, so they can be checked before importing. */
function ImportedPerson({ person }: { person: ImportedRow }) {
  const answers = Object.entries(person.answers);
  return (
    <li id={rowAnchor(person.rowNumber)} className="grid scroll-mt-24 gap-2 rounded-card bg-slate px-5 py-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="font-display text-lg font-extrabold">
          {person.firstName} {person.lastName}
        </p>
        <p className="text-sm break-all text-text-2">{person.email}</p>
        <p className="ml-auto font-display text-xs font-bold text-muted">Row {person.rowNumber}</p>
      </div>
      {answers.length > 0 && (
        <dl className="grid gap-1.5 text-sm">
          {answers.map(([question, answer]) => (
            <div key={question}>
              <dt className="font-display font-bold text-muted">{question}</dt>
              <dd className="break-words whitespace-pre-line text-text-2">{answer}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}
