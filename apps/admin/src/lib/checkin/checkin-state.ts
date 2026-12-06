/**
 * Where an event's check-in stands at a moment: off, on but waiting for a start time, on and not open yet, open,
 * or over. The database decides when the window is; this only compares it with the clock, so the tab, its status
 * line and the green dot on the tab all agree.
 */
import type { EventCheckin } from '../../types/attendance';

export type CheckinState =
  | Readonly<{ kind: 'off' }>
  /** On, but the event has no start time, so there is no window to open. */
  | Readonly<{ kind: 'no-start' }>
  | Readonly<{ kind: 'before'; opensAt: string }>
  | Readonly<{ kind: 'open'; closesAt: string }>
  | Readonly<{ kind: 'over' }>;

export function checkinState({ settings, window }: EventCheckin, now: Date): CheckinState {
  if (!settings.enabled) return { kind: 'off' };
  if (window === null) return { kind: 'no-start' };
  const time = now.getTime();
  if (time < Date.parse(window.opensAt)) return { kind: 'before', opensAt: window.opensAt };
  if (time < Date.parse(window.closesAt)) return { kind: 'open', closesAt: window.closesAt };
  return { kind: 'over' };
}

/** When a state next changes by itself, as time passes: when it opens, or when it closes. Null when it won't. */
export function nextChange(state: CheckinState): string | null {
  if (state.kind === 'before') return state.opensAt;
  if (state.kind === 'open') return state.closesAt;
  return null;
}
