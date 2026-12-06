/**
 * Who came to an event, loaded by TanStack Query and kept live: the list is read again whenever someone checks in
 * or is taken off, by anyone. Also the changes that refresh it: add, remove and import.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import {
  addAttendee,
  importAttendance,
  listAttendance,
  removeAttendee,
  watchAttendance,
} from '../lib/data/attendance';
import type { Attendee, AttendeeFields, ImportedAttendee } from '../types/attendance';

const makeAttendanceKey = (eventId: string) => ['attendance', eventId] as const;

/** Everyone on an event's list, latest first, updating live while it is shown. */
export function useAttendance(eventId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const refresh = () => void queryClient.invalidateQueries({ queryKey: makeAttendanceKey(eventId) });
    return watchAttendance(eventId, refresh);
  }, [eventId, queryClient]);
  return useQuery({ queryKey: makeAttendanceKey(eventId), queryFn: () => listAttendance(eventId) });
}

/** Refreshes an event's list once a change has been saved. */
function useRefreshAttendance(eventId: string) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: makeAttendanceKey(eventId) });
}

/** Adds someone by hand, recorded as added by `addedBy`, the signed-in admin's name. */
export function useAddAttendee(eventId: string, addedBy: string) {
  const refresh = useRefreshAttendance(eventId);
  return useMutation({
    mutationFn: (fields: AttendeeFields) => addAttendee(eventId, fields, addedBy),
    onSuccess: refresh,
  });
}

export function useRemoveAttendee(eventId: string) {
  const refresh = useRefreshAttendance(eventId);
  return useMutation({ mutationFn: (attendee: Attendee) => removeAttendee(attendee), onSuccess: refresh });
}

export function useImportAttendance(eventId: string) {
  const refresh = useRefreshAttendance(eventId);
  return useMutation({
    mutationFn: (people: readonly ImportedAttendee[]) => importAttendance(eventId, people),
    onSuccess: refresh,
  });
}
