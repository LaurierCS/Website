/**
 * The home page's polls, loaded by TanStack Query and kept live: they're read again whenever a poll starts or
 * closes or a vote comes in. Also starting and closing a poll.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { closePoll, listPolls, startPoll, watchPolls } from '../lib/data/polls';
import type { NewPoll } from '../types/poll';

const POLLS_KEY = ['polls'] as const;

/** The newest polls first, updating live while they are shown. */
export function usePolls() {
  const queryClient = useQueryClient();
  useEffect(() => watchPolls(() => void queryClient.invalidateQueries({ queryKey: POLLS_KEY })), [queryClient]);
  return useQuery({ queryKey: POLLS_KEY, queryFn: listPolls });
}

function useRefreshPolls() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: POLLS_KEY });
}

export function useStartPoll() {
  const refresh = useRefreshPolls();
  return useMutation({ mutationFn: (poll: NewPoll) => startPoll(poll), onSuccess: refresh });
}

export function useClosePoll() {
  const refresh = useRefreshPolls();
  return useMutation({ mutationFn: (pollId: string) => closePoll(pollId), onSuccess: refresh });
}
