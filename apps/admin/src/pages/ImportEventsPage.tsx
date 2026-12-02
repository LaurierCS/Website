/**
 * Importing events from a CSV file, as a print order: the file is checked against the saved events and the
 * buildings, the new and updated ones come out of the press as the tickets they will be, and Import saves all of
 * them or none.
 */
import { EVENT_IMPORT } from '../components/events/event-import';
import { ImportTicket } from '../components/events/ImportTicket';
import { CsvImport } from '../components/ui/CsvImport';
import { CsvImportPage } from '../components/ui/CsvImportPage';
import type { ImportView } from '../components/ui/import-view';
import { useBuildings } from '../hooks/useBuildings';
import { useEvents, useImportEvents } from '../hooks/useEvents';
import { eventsCsv } from '../lib/csv/events-csv';
import { PATHS } from '../paths';
import type { Event, EventFields } from '../types/event';

const BACK = { to: PATHS.events, section: 'Events' };

const VIEW: ImportView<Event, EventFields> = { ...EVENT_IMPORT, front: (entry) => <ImportTicket entry={entry} /> };

export function ImportEventsPage() {
  const events = useEvents();
  const buildings = useBuildings();
  const saver = useImportEvents();
  return (
    <CsvImportPage title="Import events" back={BACK} loadingLabel="Loading the events" queries={[events, buildings]}>
      {events.data && buildings.data && (
        <CsvImport format={eventsCsv(buildings.data)} saved={events.data} view={VIEW} saver={saver} back={BACK} />
      )}
    </CsvImportPage>
  );
}
