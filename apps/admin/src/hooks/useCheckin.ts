/**
 * Event check-in loaded and cached by TanStack Query: an event's settings and window, where it stands right now,
 * the event check-in is about right now, and the changes that refresh them.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  getCheckinEvent,
  getEventCheckin,
  newCheckinCode,
  setCheckinEnabled,
  setCheckinFormUrl,
} from '../lib/data/checkin';
import { type CheckinState, checkinState, nextChange } from '../lib/checkin/checkin-state';

// Every check-in query starts with this key, so one invalidation refreshes an event's tab and the banner.
const CHECKIN_KEY = ['checkin'] as const;
const makeEventCheckinKey = (eventId: string) => [...CHECKIN_KEY, 'event', eventId] as const;

// The banner's event changes as time passes (a window opens or closes), not only when someone saves something.
const CHECKIN_EVENT_REFRESH_MS = 60_000;

/** One event's check-in settings and window; `data` is null when there is no such event. */
export function useEventCheckin(eventId: string) {
  return useQuery({ queryKey: makeEventCheckinKey(eventId), queryFn: () => getEventCheckin(eventId) });
}

// A timer longer than this never fires in browsers (it overflows a 32-bit number), so far-off changes wait in steps.
const LONGEST_TIMER_MS = 2 ** 31 - 1;

/**
 * Where an event's check-in stands right now; null until it has loaded. It looks at the clock again only when
 * check-in opens or closes, so a page that shows it (the whole edit page, for the tab's dot) isn't redrawn on a
 * timer.
 */
export function useCheckinState(eventId: string): CheckinState | null {
  const checkin = useEventCheckin(eventId);
  const [now, setNow] = useState(() => new Date());
  const state = checkin.data ? checkinState(checkin.data, now) : null;
  const changesAt = state ? nextChange(state) : null;

  useEffect(() => {
    if (changesAt === null) return;
    const wait = Math.min(Math.max(Date.parse(changesAt) - Date.now(), 0), LONGEST_TIMER_MS);
    const timer = setTimeout(() => setNow(new Date()), wait);
    return () => clearTimeout(timer);
  }, [changesAt, now]);

  return state;
}

/** The event check-in is about right now, read again every minute; `data` is null when nothing is coming up. */
export function useCheckinEvent() {
  return useQuery({
    queryKey: [...CHECKIN_KEY, 'now'],
    queryFn: getCheckinEvent,
    refetchInterval: CHECKIN_EVENT_REFRESH_MS,
  });
}

/** Refreshes every check-in query once a change has been saved. */
function useRefreshCheckin() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: CHECKIN_KEY });
}

export function useSetCheckinEnabled(eventId: string) {
  const refresh = useRefreshCheckin();
  return useMutation({
    mutationFn: ({ on, currentCode }: { on: boolean; currentCode: string | null }) =>
      setCheckinEnabled(eventId, on, currentCode),
    onSuccess: refresh,
  });
}

export function useNewCheckinCode(eventId: string) {
  const refresh = useRefreshCheckin();
  return useMutation({ mutationFn: () => newCheckinCode(eventId), onSuccess: refresh });
}

export function useSetCheckinFormUrl(eventId: string) {
  const refresh = useRefreshCheckin();
  return useMutation({ mutationFn: (url: string | null) => setCheckinFormUrl(eventId, url), onSuccess: refresh });
}
