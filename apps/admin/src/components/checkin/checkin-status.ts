/**
 * The status line at the top of the check-in panel, for each state check-in can be in. Phones get a shorter line,
 * since the switch shares the row. Only an open check-in is green, so green always means "people can check in".
 */
import type { CheckinState } from '../../lib/checkin/checkin-state';
import { clubTime, clubWhen } from '../../lib/time/dates';

export type CheckinStatus = Readonly<{ live: boolean; text: string; phoneText: string }>;

export function checkinStatus(state: CheckinState, now: Date): CheckinStatus {
  switch (state.kind) {
    case 'off':
      return { live: false, text: 'Check-in is off', phoneText: 'Off' };
    case 'no-start':
      return { live: false, text: 'Set a start time to use check-in', phoneText: 'Needs a start time' };
    case 'before': {
      const when = clubWhen(state.opensAt, now);
      return { live: false, text: `Check-in opens ${when}`, phoneText: `Opens ${when}` };
    }
    case 'open': {
      const closes = clubTime(state.closesAt);
      return { live: true, text: `Check-in open · closes ${closes}`, phoneText: `Open · closes ${closes}` };
    }
    case 'over':
      return { live: false, text: 'Closed, the event has ended', phoneText: 'Closed, event ended' };
  }
}
