/** Tests reading, adding, removing, importing and watching the people who came to an event. */
import {
  addAttendee,
  importAttendance,
  listAttendance,
  removeAttendee,
  watchAttendance,
} from '../../../src/lib/data/attendance';
import { ConflictError, UnavailableError } from '../../../src/lib/server/errors';
import type { Attendee } from '../../../src/types/attendance';
import { installV2Rpc, installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const EVENT_ID = '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b';

const ROW = {
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  event_id: EVENT_ID,
  first_name: 'Sam',
  last_name: 'Rivera',
  email: 'rive1234@mylaurier.ca',
  answers: { Year: '2' },
  source: 'qr',
  added_by: null,
  created_at: '2026-12-11T00:02:00.123456+00:00',
};

const SAM: Attendee = {
  id: ROW.id,
  eventId: EVENT_ID,
  firstName: 'Sam',
  lastName: 'Rivera',
  email: 'rive1234@mylaurier.ca',
  answers: { Year: '2' },
  source: 'qr',
  addedBy: null,
  createdAt: ROW.created_at,
};

const FIELDS = { firstName: 'Ana', lastName: 'Ferreira', username: 'a.ferreira', domain: 'wlu.ca' } as const;

describe('listAttendance', () => {
  function installList(result: Readonly<{ data: unknown; error: unknown }>) {
    const order = vi.fn().mockResolvedValue(result);
    const eq = vi.fn(() => ({ order }));
    installV2Supabase({ event_attendance: { select: vi.fn(() => ({ eq })) } });
    return { eq, order };
  }

  it("turns an event's rows into attendees, latest first", async () => {
    const { eq, order } = installList({ data: [ROW], error: null });

    expect(await listAttendance(EVENT_ID)).toEqual([SAM]);
    expect(eq).toHaveBeenCalledWith('event_id', EVENT_ID);
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('leaves out a malformed row and logs it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    installList({ data: [ROW, { ...ROW, id: 'other', email: 'sam@gmail.com' }], error: null });

    expect(await listAttendance(EVENT_ID)).toEqual([SAM]);
    expect(warn).toHaveBeenCalledWith('event_attendance.row_skipped', expect.objectContaining({ id: 'other' }));
  });

  it('reports a failed read as unavailable', async () => {
    installList({ data: null, error: { message: 'boom' } });

    await expect(listAttendance(EVENT_ID)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('addAttendee', () => {
  function installInsert(result: Readonly<{ data: unknown; error: unknown }>) {
    const insert = vi.fn(() => ({ select: vi.fn().mockResolvedValue(result) }));
    installV2Supabase({ event_attendance: { insert } });
    return insert;
  }

  it('saves them as added by hand, by the admin who added them', async () => {
    const insert = installInsert({ data: [{ id: 'new' }], error: null });

    await addAttendee(EVENT_ID, FIELDS, 'Sam Rivera');

    expect(insert).toHaveBeenCalledWith({
      event_id: EVENT_ID,
      first_name: 'Ana',
      last_name: 'Ferreira',
      email: 'a.ferreira@wlu.ca',
      source: 'manual',
      added_by: 'Sam Rivera',
    });
  });

  it('says when they are already on the list, pointing at the username', async () => {
    installInsert({ data: null, error: { code: '23505', message: 'duplicate key' } });

    const failure = addAttendee(EVENT_ID, FIELDS, 'Sam Rivera');

    await expect(failure).rejects.toBeInstanceOf(ConflictError);
    await expect(failure).rejects.toMatchObject({ message: 'a.ferreira@wlu.ca is already checked in.', field: 'username' });
  });

  it('reports any other failure as unavailable', async () => {
    installInsert({ data: null, error: { code: '42501', message: 'refused' } });

    await expect(addAttendee(EVENT_ID, FIELDS, 'Sam Rivera')).rejects.toThrow("Ana Ferreira couldn't be added.");
  });
});

describe('removeAttendee', () => {
  function installDelete(result: Readonly<{ data: unknown; error: unknown }>) {
    const eq = vi.fn(() => ({ select: vi.fn().mockResolvedValue(result) }));
    installV2Supabase({ event_attendance: { delete: vi.fn(() => ({ eq })) } });
    return eq;
  }

  it('deletes them by id', async () => {
    const eq = installDelete({ data: [{ id: SAM.id }], error: null });

    await removeAttendee(SAM);

    expect(eq).toHaveBeenCalledWith('id', SAM.id);
  });

  it('counts a delete that removed nobody as a failure', async () => {
    installDelete({ data: [], error: null });

    await expect(removeAttendee(SAM)).rejects.toThrow("Sam Rivera couldn't be removed.");
  });
});

describe('importAttendance', () => {
  const PEOPLE = [{ firstName: 'Priya', lastName: 'Natarajan', email: 'nata4410@mylaurier.ca', answers: { Year: '2' } }];

  it('sends the people in column names and returns what was added and skipped', async () => {
    const rpc = installV2Rpc({ data: [{ added: 1, skipped: 0 }], error: null });

    expect(await importAttendance(EVENT_ID, PEOPLE)).toEqual({ added: 1, skipped: 0 });
    expect(rpc).toHaveBeenCalledWith('import_attendance', {
      event_id: EVENT_ID,
      rows: [{ first_name: 'Priya', last_name: 'Natarajan', email: 'nata4410@mylaurier.ca', answers: { Year: '2' } }],
    });
  });

  it('reports a refused import as nothing saved', async () => {
    installV2Rpc({ data: null, error: { message: 'check violation' } });

    await expect(importAttendance(EVENT_ID, PEOPLE)).rejects.toThrow("The import couldn't be saved, so nothing was changed.");
  });
});

describe('watchAttendance', () => {
  it("listens for check-ins on the event and any removal, and stops when asked", () => {
    const channel = { on: vi.fn(), subscribe: vi.fn() };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    const removeChannel = vi.fn().mockResolvedValue('ok');
    installV2Supabase({}, { channel: vi.fn(() => channel), removeChannel });
    const onChange = vi.fn();

    const stop = watchAttendance(EVENT_ID, onChange);

    expect(channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      { event: 'INSERT', schema: 'v2', table: 'event_attendance', filter: `event_id=eq.${EVENT_ID}` },
      onChange,
    );
    expect(channel.on).toHaveBeenCalledWith('postgres_changes', { event: 'DELETE', schema: 'v2', table: 'event_attendance' }, onChange);
    expect(channel.subscribe).toHaveBeenCalled();

    stop();
    expect(removeChannel).toHaveBeenCalledWith(channel);
  });
});
