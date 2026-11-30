/** An event's topics loaded and cached by TanStack Query, and saving the list. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listTopics, saveTopics } from '../lib/data/event-topics';
import type { TopicFields } from '../types/event-topic';

const makeTopicsKey = (eventId: string) => ['topics', eventId] as const;

export function useEventTopics(eventId: string) {
  return useQuery({ queryKey: makeTopicsKey(eventId), queryFn: () => listTopics(eventId) });
}

export function useSaveTopics(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (topics: readonly TopicFields[]) => saveTopics(eventId, topics),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: makeTopicsKey(eventId) }),
  });
}
