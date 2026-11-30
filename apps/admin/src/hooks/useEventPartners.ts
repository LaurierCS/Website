/** The companies an event is run with, loaded and cached by TanStack Query, and saving the list. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listPartners, savePartners } from '../lib/data/event-partners';

const makePartnersKey = (eventId: string) => ['partners', eventId] as const;

export function useEventPartners(eventId: string) {
  return useQuery({ queryKey: makePartnersKey(eventId), queryFn: () => listPartners(eventId) });
}

export function useSavePartners(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (companyIds: readonly string[]) => savePartners(eventId, companyIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: makePartnersKey(eventId) }),
  });
}
