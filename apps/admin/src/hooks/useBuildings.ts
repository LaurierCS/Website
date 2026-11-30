/** The campus buildings, loaded and cached by TanStack Query, for the event form's building picker. */
import { useQuery } from '@tanstack/react-query';
import { listBuildings } from '../lib/data/buildings';

const BUILDINGS_KEY = ['buildings'] as const;

export function useBuildings() {
  // Buildings change a few times a year at most, so one read per visit is plenty.
  return useQuery({ queryKey: BUILDINGS_KEY, queryFn: listBuildings, staleTime: Infinity });
}
