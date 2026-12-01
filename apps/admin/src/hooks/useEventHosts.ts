/** An event's speakers and hosts, loaded and cached by TanStack Query, and saving the list. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listHosts, saveHosts } from '../lib/data/event-hosts';
import type { HostRef } from '../types/event-host';
import { GUESTS_KEY } from './useGuests';

// Under the guests key: a guest's Speaks at and an event's speakers are the same rows, so refreshing the guests
// after either change refreshes both.
const makeHostsKey = (eventId: string) => [...GUESTS_KEY, 'hosts', eventId] as const;

export function useEventHosts(eventId: string) {
  return useQuery({ queryKey: makeHostsKey(eventId), queryFn: () => listHosts(eventId) });
}

/** Saves the list, then refreshes the guests' queries, which include this list and each guest's Speaks at. */
export function useSaveHosts(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hosts: readonly HostRef[]) => saveHosts(eventId, hosts),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GUESTS_KEY }),
  });
}
