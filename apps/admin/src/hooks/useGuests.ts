/** Guests loaded and cached by TanStack Query, and the changes that refresh them. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listSpeakerLinks, setGuestEvents } from '../lib/data/event-hosts';
import {
  createGuest,
  deleteGuest,
  getGuest,
  getGuestUses,
  importGuests,
  listGuestBook,
  listGuests,
  updateGuest,
} from '../lib/data/guests';
import { type ReadyImport, rowsToSave } from '../lib/csv/csv-import';
import type { PictureChange } from '../lib/ui/images';
import type { Guest, GuestFields } from '../types/guest';
import { speakersAt, type SpeakersAt } from '../types/speakers';

// Every guests query starts with this key, so one invalidation refreshes the list, any open guest and who speaks
// where.
export const GUESTS_KEY = ['guests'] as const;

export function useGuests() {
  return useQuery({ queryKey: GUESTS_KEY, queryFn: listGuests });
}

/** The guest book: every guest with their company and how many events and photos they're in. */
export function useGuestBook() {
  return useQuery({ queryKey: [...GUESTS_KEY, 'book'], queryFn: listGuestBook });
}

/** The events a guest speaks at and how many photos they're tagged in. */
export function useGuestUses(id: string) {
  return useQuery({ queryKey: [...GUESTS_KEY, id, 'uses'], queryFn: () => getGuestUses(id) });
}

/** The speakers to offer for tagging photos at some events: only the guests speaking at them. */
export function useSpeakersAt(): SpeakersAt {
  const guests = useGuests();
  const links = useQuery({ queryKey: [...GUESTS_KEY, 'speaker-links'], queryFn: listSpeakerLinks });
  return (eventIds) => {
    if (guests.status === 'error' || links.status === 'error') return { status: 'failed' };
    if (guests.status === 'pending' || links.status === 'pending') return { status: 'loading' };
    return speakersAt(eventIds, guests.data, links.data);
  };
}

/** One guest for the edit page; `data` is null when there is no such guest. */
export function useGuest(id: string) {
  return useQuery({ queryKey: [...GUESTS_KEY, id], queryFn: () => getGuest(id) });
}

/** Refreshes every guests query once a change has been saved. */
function useRefreshGuests() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: GUESTS_KEY });
}

type NewGuest = { fields: GuestFields; picture: PictureChange; eventIds: readonly string[] };

/** Adds a guest and puts them on the events they speak at, all or nothing. */
export function useCreateGuest() {
  const refresh = useRefreshGuests();
  return useMutation({
    mutationFn: ({ fields, picture, eventIds }: NewGuest) => createGuest(fields, picture, eventIds),
    onSuccess: refresh,
  });
}

type GuestChanges = { changes: Partial<GuestFields>; picture: PictureChange; eventIds: readonly string[] };

/** Saves a guest's changed fields and headshot, then the events they speak at. */
export function useUpdateGuest(guest: Guest) {
  const refresh = useRefreshGuests();
  return useMutation({
    mutationFn: async ({ changes, picture, eventIds }: GuestChanges) => {
      await updateGuest(guest, changes, picture);
      await setGuestEvents(guest.id, eventIds);
    },
    // Refreshed even when the events fail after the rest saved, so the page shows what was saved.
    onSettled: refresh,
  });
}

/** Saves a checked CSV import of guests, all or nothing. */
export function useImportGuests() {
  const refresh = useRefreshGuests();
  return useMutation({ mutationFn: (plan: ReadyImport<Guest, GuestFields>) => importGuests(rowsToSave(plan)), onSuccess: refresh });
}

export function useDeleteGuest() {
  const refresh = useRefreshGuests();
  return useMutation({ mutationFn: (guest: Guest) => deleteGuest(guest), onSuccess: refresh });
}
