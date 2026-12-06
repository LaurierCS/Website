/**
 * Importing people onto an event's door list from a CSV file: an earlier export, or a Google Form's responses.
 * The event (for its name and the way back) and its list (to skip anyone already on it) load first.
 */
import { Link, useParams } from 'react-router';
import { AttendanceImport } from '../components/checkin/AttendanceImport';
import { editEventLink } from '../components/events/edit-tabs';
import { CsvImportPage } from '../components/ui/CsvImportPage';
import { useAttendance } from '../hooks/useAttendance';
import { useEvent } from '../hooks/useEvents';
import { PATHS } from '../paths';

export function ImportAttendancePage() {
  // The route is `/events/:id/attendance/import`, so the id is always there.
  const { id = '' } = useParams();
  const event = useEvent(id);
  const attendance = useAttendance(id);
  const back = { to: editEventLink(id, 'checkin'), section: 'Check-in' };

  return (
    <CsvImportPage
      title="Import attendance"
      back={back}
      loadingLabel="Loading the door list"
      queries={[event, attendance]}
    >
      {event.data === null ? (
        <div>
          <p className="text-text-2">There's no event at this address. It may have been deleted.</p>
          <Link
            to={PATHS.events}
            className="mt-4 inline-flex font-display text-lg font-bold text-sky underline-offset-4 hover:underline"
          >
            Back to Events
          </Link>
        </div>
      ) : (
        event.data &&
        attendance.data && (
          <>
            <p className="-mt-4 mb-6 font-display text-xl font-bold text-text-2">{event.data.title}</p>
            <AttendanceImport eventId={id} saved={attendance.data} back={back} />
          </>
        )
      )}
    </CsvImportPage>
  );
}
