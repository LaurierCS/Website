import { csvFile } from '../../../src/lib/csv/csv-formats';
import { EVENTS_EXPORT, eventsCsv } from '../../../src/lib/csv/events-csv';
import { eventFieldsOf } from '../../../src/lib/form/event-form';
import type { Building } from '../../../src/types/building';
import { sampleEvent } from '../../fixtures/events';
import { cellsOf, lines } from './csv-test-helpers';

const BUILDINGS: readonly Building[] = [
  { code: 'BA', name: 'Bricker Academic' },
  { code: 'N', name: 'Science' },
];
const EVENTS_CSV = eventsCsv(BUILDINGS);

const HACK_NIGHT = sampleEvent({
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  title: 'Hack Night',
  date: '2026-11-20',
  pictureUrl: 'https://lcs.supabase.co/storage/v1/object/public/event-media/hack.png',
});

/** An event with every field the file has filled in. */
const FULL = sampleEvent({
  id: '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a',
  title: 'Meet the Professionals',
  slug: 'meet-the-professionals-2026',
  date: '2026-11-19',
  category: 'meet_the_pros',
  startTime: '19:30:00',
  endTime: '21:00:00',
  buildingCode: 'BA',
  room: '201',
  streamUrl: 'https://youtube.com/live/abc',
  highlights: ['food', 'speaker_series'],
  dressCode: 'Business casual',
  primaryColour: '#ff9770',
  secondaryColour: '#ffd670',
  description: 'Bring a **resume**.',
});

type EventRow = Readonly<Record<(typeof EVENTS_EXPORT.columns)[number], string>>;

// A new row: a title, day, category and in person, and every other cell empty.
const NEW_ROW: EventRow = { ...EVENTS_EXPORT.toRow(HACK_NIGHT), id: '', slug: '' };

/** A new row with the cells given changed. */
function newRow(cells: Partial<EventRow>) {
  return cellsOf({ ...NEW_ROW, ...cells });
}

describe('events as a CSV file', () => {
  it('writes every column the form has, with the database names, empty for no value, and no poster', () => {
    expect(lines(csvFile(EVENTS_EXPORT, [HACK_NIGHT], '2026-11-22').text)).toEqual([
      'id,title,slug,date,start_time,end_time,category,format,building_code,room,meeting_url,stream_url,highlights,dress_code,primary_colour,secondary_colour,description',
      '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f,Hack Night,sample-event-2026,2026-11-20,,,social,in_person,,,,,,,,,',
    ]);
  });

  it('writes times like the tickets do and highlights with commas', () => {
    expect(EVENTS_EXPORT.toRow(FULL)).toMatchObject({ start_time: '7:30PM', end_time: '9:00PM', highlights: 'food, speaker_series' });
  });

  it('reads an exported row back as exactly what is saved', () => {
    expect(EVENTS_CSV.fromRow(cellsOf(EVENTS_EXPORT.toRow(FULL)), FULL)).toEqual({ ok: true, fields: eventFieldsOf(FULL) });
  });
});

describe('reading an event row back', () => {
  it('reads categories, highlights and buildings by name in any case, and times in either style', () => {
    const result = EVENTS_CSV.fromRow(
      newRow({
        title: '  Hack Night  ',
        category: 'Meet the Pros',
        start_time: '7:30 pm',
        end_time: '21:00',
        building_code: 'ba',
        room: ' 201 ',
        highlights: 'Food, speaker_series, food',
      }),
      null,
    );

    expect(result).toEqual({
      ok: true,
      fields: expect.objectContaining({
        title: 'Hack Night',
        category: 'meet_the_pros',
        startTime: '19:30:00',
        endTime: '21:00:00',
        format: 'in_person',
        buildingCode: 'BA',
        room: '201',
        highlights: ['food', 'speaker_series'],
        description: null,
      }),
    });
  });

  it('reads an online event with its meeting link and no place', () => {
    const result = EVENTS_CSV.fromRow(newRow({ format: 'Online', meeting_url: 'https://zoom.us/j/123' }), null);

    expect(result).toMatchObject({ ok: true, fields: { format: 'online', meetingUrl: 'https://zoom.us/j/123', buildingCode: null, room: null } });
  });

  it('leaves the slug out of a new row without one, so the database makes it, and keeps a saved one', () => {
    const added = EVENTS_CSV.fromRow(newRow({}), null);
    const changed = EVENTS_CSV.fromRow(cellsOf({ ...EVENTS_EXPORT.toRow(FULL), slug: ' ' }), FULL);

    expect(added.ok && 'slug' in added.fields).toBe(false);
    expect(changed).toMatchObject({ ok: true, fields: { slug: 'meet-the-professionals-2026' } });
  });

  it('says what is wrong with each cell, in words for a spreadsheet', () => {
    const result = EVENTS_CSV.fromRow(
      newRow({
        title: ' ',
        date: '11/20/2026',
        category: 'party',
        format: 'zoom',
        building_code: 'XYZ',
        highlights: 'food, pizza',
        start_time: 'evening',
      }),
      null,
    );

    expect(result).toEqual({
      ok: false,
      problems: [
        'Write category as one of: review, social, career, workshop, hackathon, meet_the_pros.',
        'Write format as in_person or online.',
        "There's no building with the code XYZ. Use one of: BA, N.",
        'Write highlights as any of: food, snacks, drinks, speaker_series, with commas between them.',
        'Write start_time like 7:30PM, or leave it empty.',
        'Give the event a title.',
        'Write the date as year-month-day, like 2026-11-20.',
      ],
    });
  });

  it('refuses an end that is not after the start, and an end with no start', () => {
    expect(EVENTS_CSV.fromRow(newRow({ start_time: '9:00PM', end_time: '7:00PM' }), null)).toEqual({
      ok: false,
      problems: ['The end_time must be after the start_time.'],
    });
    expect(EVENTS_CSV.fromRow(newRow({ end_time: '9:00PM' }), null)).toEqual({
      ok: false,
      problems: ['Write a start_time too, or leave end_time empty.'],
    });
  });

  it('refuses what the event form refuses, naming the column', () => {
    expect(EVENTS_CSV.fromRow(newRow({ stream_url: 'youtube.com/live/abc' }), null)).toEqual({
      ok: false,
      problems: ['Write stream_url as the whole link, starting with https://, or leave it empty.'],
    });
    expect(EVENTS_CSV.fromRow(newRow({ room: '201' }), null)).toEqual({
      ok: false,
      problems: ['Write the building_code of the building the room is in.'],
    });
    expect(EVENTS_CSV.fromRow(newRow({ primary_colour: 'orange' }), null)).toEqual({
      ok: false,
      problems: ['Write primary_colour like #ff9770, or leave it empty.'],
    });
  });
});
