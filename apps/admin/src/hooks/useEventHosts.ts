/** Event hosts loaded and saved as an ordered list. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listHosts, saveHosts } from '../lib/data/event-hosts';
import type { HostFields } from '../types/event-host';
import { GUESTS_KEY } from './useGuests';

const makeHostsKey = (eventId: string) => ['hosts', eventId] as const;

/** Loads display-ready hosts for one event. */
export function useEventHosts(eventId: string) {
  return useQuery({ queryKey: makeHostsKey(eventId), queryFn: () => listHosts(eventId) });
}

/** Saves hosts and refreshes guest event links, which power both the guest page and photo tagging. */
export function useSaveHosts(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (people: readonly HostFields[]) => saveHosts(eventId, people),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: makeHostsKey(eventId) }),
        queryClient.invalidateQueries({ queryKey: GUESTS_KEY }),
      ]),
  });
}
