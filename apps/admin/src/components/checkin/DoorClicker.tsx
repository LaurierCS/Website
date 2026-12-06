/**
 * The door clicker: the card the exec at the door watches. Whether check-in is open (and the switch for it), how
 * many are in the room, the code to read out, and the Google Form option. Turning it on makes a code the first
 * time, so it can never be open with nothing to show.
 */
import type { CheckinState } from '../../lib/checkin/checkin-state';
import type { RoomCount } from '../../lib/checkin/room-count';
import { messageFor } from '../../lib/server/errors';
import { useSetCheckinEnabled } from '../../hooks/useCheckin';
import type { EventCheckin } from '../../types/attendance';
import { Switch } from '../ui/Switch';
import { CheckinCodeRow } from './CheckinCodeRow';
import { CheckinFormLink } from './CheckinFormLink';
import { checkinStatus } from './checkin-status';
import { RoomCounter } from './RoomCounter';

type DoorClickerProps = {
  eventId: string;
  checkin: EventCheckin;
  state: CheckinState;
  now: Date;
  room: RoomCount | null;
  /** Why the list couldn't be loaded, if it couldn't. */
  roomFailure: string | null;
};

export function DoorClicker({ eventId, checkin, state, now, room, roomFailure }: DoorClickerProps) {
  const { settings } = checkin;
  const toggle = useSetCheckinEnabled(eventId);
  const status = checkinStatus(state, now);

  return (
    <section aria-label="Check-in at the door" className="grid grid-cols-1 content-start gap-5 rounded-card bg-slate px-5 py-5 sm:px-7 sm:py-6.5">
      <div className="flex items-center gap-3">
        <p
          role="status"
          className={`flex items-center gap-2 font-display text-base font-bold ${status.live ? 'text-live' : 'text-muted'}`}
        >
          <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${status.live ? 'bg-live' : 'bg-line'}`} />
          <span aria-hidden="true" className="sm:hidden">
            {status.phoneText}
          </span>
          <span className="max-sm:sr-only">{status.text}</span>
        </p>
        <div className="ml-auto">
          <Switch
            checked={settings.enabled}
            saving={toggle.isPending}
            label="Check-in for this event"
            tone="live"
            disabled={state.kind === 'over'}
            onChange={(on) => toggle.mutate({ on, currentCode: settings.code })}
          />
        </div>
      </div>
      {toggle.isError && (
        <p role="alert" className="-mt-2 text-sm font-medium text-danger-soft">
          {messageFor(toggle.error)}
        </p>
      )}
      <RoomCounter room={room} failure={roomFailure} />
      <CheckinCodeRow eventId={eventId} code={settings.code} />
      <div className="max-sm:hidden">
        <CheckinFormLink eventId={eventId} formUrl={settings.formUrl} />
      </div>
    </section>
  );
}
