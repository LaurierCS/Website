import { checkinState, nextChange } from '../../../src/lib/checkin/checkin-state';
import { type EventCheckin, NO_CHECKIN } from '../../../src/types/attendance';

const WINDOW = { opensAt: '2026-12-10T23:45:00+00:00', closesAt: '2026-12-11T03:00:00+00:00' };
const on = (window: EventCheckin['window']): EventCheckin => ({
  settings: { ...NO_CHECKIN, enabled: true, code: 'KQRT' },
  window,
});

describe('checkinState', () => {
  it('is off when check-in is turned off, even inside the window', () => {
    expect(checkinState({ settings: NO_CHECKIN, window: WINDOW }, new Date('2026-12-11T00:00:00Z'))).toEqual({ kind: 'off' });
  });

  it('waits for a start time when the event has none', () => {
    expect(checkinState(on(null), new Date('2026-12-11T00:00:00Z'))).toEqual({ kind: 'no-start' });
  });

  it('is not open yet before the window opens', () => {
    expect(checkinState(on(WINDOW), new Date('2026-12-10T23:44:59Z'))).toEqual({ kind: 'before', opensAt: WINDOW.opensAt });
  });

  it('is open from the moment the window opens', () => {
    expect(checkinState(on(WINDOW), new Date('2026-12-10T23:45:00Z'))).toEqual({ kind: 'open', closesAt: WINDOW.closesAt });
  });

  it('is over from the moment the window closes', () => {
    expect(checkinState(on(WINDOW), new Date('2026-12-11T03:00:00Z'))).toEqual({ kind: 'over' });
  });
});

describe('nextChange', () => {
  it('is when check-in opens, then when it closes, then never', () => {
    expect(nextChange({ kind: 'before', opensAt: WINDOW.opensAt })).toBe(WINDOW.opensAt);
    expect(nextChange({ kind: 'open', closesAt: WINDOW.closesAt })).toBe(WINDOW.closesAt);
    expect(nextChange({ kind: 'over' })).toBeNull();
    expect(nextChange({ kind: 'off' })).toBeNull();
  });
});
