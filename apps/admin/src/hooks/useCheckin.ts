/**
 * Event check-in loaded and cached by TanStack Query: an event's settings and window, the event check-in is about
 * right now, and the changes that refresh them.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getCheckinEvent,
  getEventCheckin,
  newCheckinCode,
  setCheckinEnabled,
  setCheckinFormUrl,
} from '../lib/data/checkin';

// Every check-in query starts with this key, so one invalidation refreshes an event's tab and the banner.
const CHECKIN_KEY = ['checkin'] as const;
const makeEventCheckinKey = (eventId: string) => [...CHECKIN_KEY, 'event', eventId] as const;

// The banner's event changes as time passes (a window opens or closes), not only when someone saves something.
const CHECKIN_EVENT_REFRESH_MS = 60_000;

/** One event's check-in settings and window; `data` is null when there is no such event. */
export function useEventCheckin(eventId: string) {
  return useQuery({ queryKey: makeEventCheckinKey(eventId), queryFn: () => getEventCheckin(eventId) });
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
