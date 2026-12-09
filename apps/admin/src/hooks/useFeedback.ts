/** Loads one event's feedback and refreshes the joined rows when a response changes in Realtime. */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { listFeedback, watchFeedback } from '../lib/data/feedback';

const makeFeedbackKey = (eventId: string) => ['feedback', eventId] as const;

export function useFeedback(eventId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () => void queryClient.invalidateQueries({ queryKey: makeFeedbackKey(eventId) });
    return watchFeedback(eventId, refresh);
  }, [eventId, queryClient]);
  return useQuery({ queryKey: makeFeedbackKey(eventId), queryFn: () => listFeedback(eventId) });
}
