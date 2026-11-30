import {
  changedEventFields,
  EMPTY_EVENT_FORM,
  EventFormSchema,
  eventFieldsOf,
  formValuesFor,
  lengthOptions,
  suggestedSlug,
  ticketPreview,
  toEventFields,
  unreadableTime,
} from '../../../src/lib/form/event-form';
import { sampleEvent } from '../../fixtures/events';

const EVENT = sampleEvent({
  id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e',
  title: 'CP312 Midterm Review',
  date: '2026-11-12',
  category: 'review',
  startTime: '19:30:00',
  location: 'N2085',
});

describe('the event form', () => {
  it('fills in from a saved event, with the time as the picker shows it', () => {
    expect(formValuesFor(EVENT)).toEqual({
      title: 'CP312 Midterm Review',
      date: '2026-11-12',
      category: 'review',
      slug: 'sample-event-2026',
      time: '19:30',
      length: '',
      format: 'in_person',
      buildingCode: '',
      room: '',
      meetingUrl: '',
      location: 'N2085',
      description: '',
      streamUrl: '',
      highlights: [],
      dressCode: '',
      primaryColour: '',
      secondaryColour: '',
    });
  });

  it('fills in the length from a saved end time', () => {
    expect(formValuesFor({ ...EVENT, endTime: '21:00:00' }).length).toBe('90');
  });

  it('leaves a time it cannot read out of the picker and reports it as written', () => {
    const odd = { ...EVENT, startTime: '25:99:00' };

    expect(formValuesFor(odd).time).toBe('');
    expect(unreadableTime(odd)).toBe('25:99:00');
    expect(unreadableTime(EVENT)).toBeNull();
  });

  it('saves times as v2 start_time, empty text as no value, and the defaults of a new event', () => {
    expect(toEventFields({ ...EMPTY_EVENT_FORM, title: ' Hack Night ', date: '2026-12-01', location: ' ' })).toEqual({
      title: 'Hack Night',
      date: '2026-12-01',
      category: 'social',
      startTime: null,
      endTime: null,
      format: 'in_person',
      buildingCode: null,
      room: null,
      location: null,
      meetingUrl: null,
      description: null,
      streamUrl: null,
      highlights: [],
      dressCode: null,
      primaryColour: null,
      secondaryColour: null,
    });
  });

  it('turns a saved event back into every field it has', () => {
    const themed = sampleEvent({
      ...EVENT,
      slug: 'lcs-spooktacular-2026',
      buildingCode: 'N',
      room: '2085',
      highlights: ['snacks'],
      primaryColour: '#ff9770',
      secondaryColour: '#b794ff',
    });

    expect(eventFieldsOf(themed)).toMatchObject({
      category: 'review',
      slug: 'lcs-spooktacular-2026',
      buildingCode: 'N',
      room: '2085',
      highlights: ['snacks'],
      primaryColour: '#ff9770',
      secondaryColour: '#b794ff',
    });
  });

  it('saves the end time from the start and the length', () => {
    const values = { ...formValuesFor(EVENT), length: '90' };

    expect(toEventFields(values)).toMatchObject({ startTime: '19:30:00', endTime: '21:00:00' });
    expect(toEventFields({ ...values, length: '' }).endTime).toBeNull();
  });

  it('saves the whole time when only the length changed', () => {
    const values = { ...formValuesFor(EVENT), length: '60' };

    expect(changedEventFields(values, { length: true })).toEqual({ startTime: '19:30:00', endTime: '20:30:00' });
  });

  it('saves an in-person event with a building and room, clearing its old location', () => {
    const values = { ...formValuesFor(EVENT), buildingCode: 'N', room: ' 2085 ' };

    expect(toEventFields(values)).toMatchObject({ format: 'in_person', buildingCode: 'N', room: '2085', location: null, meetingUrl: null });
  });

  it('keeps the old location while no building is picked', () => {
    expect(toEventFields(formValuesFor(EVENT))).toMatchObject({ buildingCode: null, room: null, location: 'N2085' });
  });

  it('saves an online event with its link and nothing about a place', () => {
    const values = { ...formValuesFor(EVENT), format: 'online' as const, buildingCode: 'N', room: '2085', meetingUrl: ' https://meet.google.com/abc ' };

    expect(toEventFields(values)).toMatchObject({
      format: 'online',
      buildingCode: null,
      room: null,
      location: null,
      meetingUrl: 'https://meet.google.com/abc',
    });
  });

  it('saves the whole place when any part of it changed', () => {
    const values = { ...formValuesFor(EVENT), buildingCode: 'N', room: '2085' };

    expect(changedEventFields(values, { room: true })).toEqual({
      format: 'in_person',
      buildingCode: 'N',
      room: '2085',
      meetingUrl: null,
      location: null,
    });
  });

  it('keeps only the fields that were changed', () => {
    const values = { ...formValuesFor(EVENT), title: ' Hack Night ', description: 'Bring a laptop.' };

    expect(changedEventFields(values, { title: true })).toEqual({ title: 'Hack Night' });
    expect(changedEventFields(values, {})).toEqual({});
  });
});

describe('the ticket preview', () => {
  const TODAY = '2026-11-20';
  const PICTURE = 'https://lcs.supabase.co/storage/v1/object/public/event-media/hack.png';

  it('shows the event as it will be saved', () => {
    const values = { ...EMPTY_EVENT_FORM, title: ' Hack Night ', date: '2026-12-01', time: '19:30', length: '120', buildingCode: 'BA', room: '110' };

    expect(ticketPreview(values, null, PICTURE, TODAY)).toEqual({
      face: { title: 'Hack Night', date: '2026-12-01', time: '7:30PM - 9:30PM', location: 'BA110', pictureUrl: PICTURE },
      status: 'upcoming',
    });
  });

  it('fills in what is still missing instead of showing blanks', () => {
    const empty = { ...EMPTY_EVENT_FORM, title: '  ' };

    expect(ticketPreview(empty, null, null, TODAY).face).toEqual({
      title: 'Untitled event',
      date: null,
      time: null,
      location: null,
      pictureUrl: null,
    });
  });

  it('keeps a saved time the picker cannot show while the time is left empty', () => {
    const values = formValuesFor({ ...EVENT, startTime: null });

    expect(ticketPreview(values, 'TBD', null, TODAY).face.time).toBe('TBD');
  });

  it('marks a day before today as past, and today as upcoming', () => {
    const values = formValuesFor(EVENT);

    expect(ticketPreview(values, null, null, TODAY).status).toBe('past');
    expect(ticketPreview({ ...values, date: TODAY }, null, null, TODAY).status).toBe('upcoming');
  });
});

describe('the length', () => {
  it('offers no end time first, then the usual lengths', () => {
    const options = lengthOptions({ time: '19:30', length: '' });

    expect(options[0]).toEqual({ value: '', label: 'No end time' });
    expect(options.slice(1, 4).map((option) => option.label)).toEqual(['30 min', '1 hour', '1 h 30 min']);
  });

  it('offers a saved length that is not a usual one, by its end time', () => {
    expect(lengthOptions({ time: '19:30', length: '105' })[1]).toEqual({ value: '105', label: 'Until 9:15PM (as saved)' });
  });

  it('needs a start time', () => {
    const result = EventFormSchema.safeParse({ ...formValuesFor(EVENT), time: '', length: '60' });

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['length'], message: 'Pick a start time first.' })]);
  });

  it('cannot run past midnight', () => {
    const result = EventFormSchema.safeParse({ ...formValuesFor(EVENT), time: '23:00', length: '60' });

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['length'] })]);
  });
});

describe('where the event is', () => {
  it('needs the building of a room', () => {
    const result = EventFormSchema.safeParse({ ...formValuesFor(EVENT), room: '2085' });

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['buildingCode'] })]);
  });

  it('needs a whole https link for an online event', () => {
    const result = EventFormSchema.safeParse({ ...formValuesFor(EVENT), format: 'online', meetingUrl: 'zoom.us/j/1' });

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['meetingUrl'] })]);
  });
});

describe('the link name', () => {
  it('is suggested from the title and year the way the database picks it', () => {
    expect(suggestedSlug('LCS Spooktacular!', '2026-10-30')).toBe('lcs-spooktacular-2026');
    expect(suggestedSlug('  CP312: Midterm Review  ', '2026-11-12')).toBe('cp312-midterm-review-2026');
    expect(suggestedSlug('', '')).toBe('event');
  });

  it('is left out when empty, so the database picks one or keeps the saved one', () => {
    expect(toEventFields({ ...EMPTY_EVENT_FORM, title: 'Hack Night', date: '2026-12-01' })).not.toHaveProperty('slug');
    expect(toEventFields({ ...EMPTY_EVENT_FORM, title: 'Hack Night', date: '2026-12-01', slug: ' hack-night ' }).slug).toBe('hack-night');
  });

  it('keeps the saved one when it is emptied on an edit', () => {
    expect(changedEventFields({ ...formValuesFor(EVENT), slug: '' }, { slug: true })).toEqual({});
  });

  it.each(['Hack Night', 'hack--night', 'hack_night'])('refuses %j', (slug) => {
    const result = EventFormSchema.safeParse({ ...formValuesFor(EVENT), slug });

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['slug'] })]);
  });
});

describe("what's on the event's page", () => {
  const filled = {
    ...EMPTY_EVENT_FORM,
    title: 'LCS Spooktacular',
    date: '2026-10-30',
    category: 'social' as const,
    streamUrl: ' https://youtube.com/live/abc ',
    highlights: ['snacks' as const, 'drinks' as const],
    dressCode: ' Costumes welcome ',
    primaryColour: '#FF9770',
    secondaryColour: '',
  };

  it('saves the highlights, dress code, stream link and colours, with no colour as the category default', () => {
    expect(toEventFields(filled)).toMatchObject({
      category: 'social',
      streamUrl: 'https://youtube.com/live/abc',
      highlights: ['snacks', 'drinks'],
      dressCode: 'Costumes welcome',
      primaryColour: '#ff9770',
      secondaryColour: null,
    });
  });

  it('saves the highlights when any of them changed', () => {
    expect(changedEventFields(filled, { highlights: [false, true] })).toEqual({ highlights: ['snacks', 'drinks'] });
    expect(changedEventFields(filled, { highlights: [false, false] })).toEqual({});
  });

  it('saves a new kind of event', () => {
    expect(changedEventFields({ ...filled, category: 'career' }, { category: true })).toEqual({ category: 'career' });
  });

  it.each([
    ['streamUrl', 'youtube.com/live/abc'],
    ['primaryColour', 'orange'],
    ['dressCode', 'x'.repeat(61)],
  ] as const)('refuses %s %j', (field, value) => {
    const result = EventFormSchema.safeParse({ ...filled, [field]: value });

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: [field] })]);
  });
});
