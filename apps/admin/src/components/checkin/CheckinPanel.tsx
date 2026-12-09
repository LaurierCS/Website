/**
 * The Check-in tab on an event's edit page: the door clicker and the card for the slides, side by side on a wide
 * screen and stacked on a phone, with the door list under them. Everything here saves the moment it is changed,
 * so there is no save button. The count and the list stay live while the tab is open, since people check in on
 * their own phones.
 */
import { Zap } from 'lucide-react';
import { useAttendance } from '../../hooks/useAttendance';
import { useEventCheckin } from '../../hooks/useCheckin';
import { useNow } from '../../hooks/useNow';
import { checkinState } from '../../lib/checkin/checkin-state';
import { CHECKIN_ADDRESS, checkinLink } from '../../lib/checkin/checkin-link';
import { roomCount } from '../../lib/checkin/room-count';
import { messageFor } from '../../lib/server/errors';
import type { Event } from '../../types/event';
import { Button } from '../ui/Button';
import { DoorClicker } from './DoorClicker';
import { DoorList } from './DoorList';
import { SlideCardPanel } from './SlideCardPanel';
import { FeedbackSlideCardPanel } from '../feedback/FeedbackSlideCardPanel';

// How often the tab looks at the clock: check-in opens and closes, and "in the last minute" runs out, as time
// passes. Only this tab redraws this often.
const TICK_MS = 15_000;

type CheckinPanelProps = { event: Pick<Event, 'id' | 'slug'> };

export function CheckinPanel({ event }: CheckinPanelProps) {
  const checkin = useEventCheckin(event.id);
  const attendance = useAttendance(event.id);
  const now = useNow(TICK_MS);

  if (checkin.status === 'pending') {
    return (
      <div role="status" aria-label="Loading check-in" className="h-96 animate-pulse rounded-card bg-slate motion-reduce:animate-none" />
    );
  }
  if (checkin.status === 'error' || checkin.data === null) {
    return (
      <div role="alert">
        <p className="text-text-2">
          {checkin.status === 'error' ? messageFor(checkin.error) : "This event's check-in couldn't be found."}
        </p>
        <Button variant="quiet" size="small" className="mt-4" onClick={() => void checkin.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <p className="flex items-center gap-2 text-sm text-muted">
        <Zap aria-hidden="true" className="size-4 text-yellow" />
        Changes here save straight away.
      </p>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,14fr)_minmax(0,15fr)]">
        <DoorClicker
          eventId={event.id}
          checkin={checkin.data}
          state={checkinState(checkin.data, now)}
          now={now}
          room={attendance.data ? roomCount(attendance.data, now) : null}
          roomFailure={attendance.isError ? messageFor(attendance.error) : null}
        />
        <div className="grid content-start gap-6">
          <SlideCardPanel
            link={checkin.data.settings.code ? checkinLink(checkin.data.settings.code) : null}
            label="CHECK IN"
            address={CHECKIN_ADDRESS}
            bottomLine={checkin.data.settings.code ?? ''}
            bottomLineLabel="Code"
            title="Card for the slides"
            description="Put it on the intro slide. Phones scan the QR code; the code is already in it."
            fileName={`checkin-${event.slug}`}
            emptyText="Turn check-in on and the card appears here."
          />
          <FeedbackSlideCardPanel />
        </div>
      </div>
      <DoorList eventId={event.id} attendance={attendance} now={now} />
    </div>
  );
}
