import type { Event } from '../../src/types/event';

/** A minimal v2-shaped event for tests; pass only what differs. */
export function sampleEvent(overrides: Partial<Event> & Pick<Event, 'id' | 'title' | 'date'>): Event {
  return {
    description: null,
    category: 'social',
    slug: 'sample-event-2026',
    startTime: null,
    endTime: null,
    format: 'in_person',
    buildingCode: null,
    room: null,
    location: null,
    meetingUrl: null,
    streamUrl: null,
    highlights: [],
    dressCode: null,
    primaryColour: null,
    secondaryColour: null,
    coverPath: null,
    coverPhotoId: null,
    pictureUrl: null,
    ...overrides,
  };
}
