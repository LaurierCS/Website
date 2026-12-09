/** Tests the feedback read, row validation and event-scoped Realtime subscription. */
import { listFeedback, watchFeedback } from '../../../src/lib/data/feedback';
import { UnavailableError } from '../../../src/lib/server/errors';
import { installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const EVENT_ID = '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b';
const ROW = {
  attendance_id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  event_id: EVENT_ID,
  rating: 4.5,
  comment: 'Really good event',
  created_at: '2026-12-11T00:02:00.123Z',
  updated_at: '2026-12-11T00:02:00.123Z',
  event_attendance: { first_name: 'Sam', last_name: 'Rivera', email: 'rive1234@mylaurier.ca' },
};

describe('listFeedback', () => {
  function installList(result: Readonly<{ data: unknown; error: unknown }>) {
    const order = vi.fn().mockResolvedValue(result);
    const eq = vi.fn(() => ({ order }));
    const select = vi.fn(() => ({ eq }));
    installV2Supabase({ event_feedback: { select } });
    return { select, eq, order };
  }

  it('selects only the feedback columns and visible attendance details', async () => {
    const { select, eq, order } = installList({ data: [ROW], error: null });

    expect(await listFeedback(EVENT_ID)).toEqual([{
      attendanceId: ROW.attendance_id,
      eventId: EVENT_ID,
      firstName: 'Sam',
      lastName: 'Rivera',
      email: 'rive1234@mylaurier.ca',
      rating: 4.5,
      comment: 'Really good event',
      createdAt: ROW.created_at,
      updatedAt: ROW.updated_at,
    }]);
    expect(select).toHaveBeenCalledWith(
      'attendance_id,event_id,rating,comment,created_at,updated_at,event_attendance(first_name,last_name,email)',
    );
    expect(eq).toHaveBeenCalledWith('event_id', EVENT_ID);
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('skips a malformed row without losing valid responses', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    installList({ data: [ROW, { ...ROW, attendance_id: 'bad', rating: '4' }], error: null });

    expect(await listFeedback(EVENT_ID)).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith('event_feedback.row_skipped', expect.any(Object));
  });

  it('reports a failed read', async () => {
    installList({ data: null, error: { message: 'offline' } });
    await expect(listFeedback(EVENT_ID)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('watchFeedback', () => {
  it('refreshes inserts and updates for this event and removes its channel', () => {
    const channel = { on: vi.fn(), subscribe: vi.fn() };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    const removeChannel = vi.fn().mockResolvedValue('ok');
    installV2Supabase({}, { channel: vi.fn(() => channel), removeChannel });
    const refresh = vi.fn();

    const stop = watchFeedback(EVENT_ID, refresh);
    expect(channel.on).toHaveBeenCalledWith('postgres_changes', {
      event: '*', schema: 'v2', table: 'event_feedback', filter: `event_id=eq.${EVENT_ID}`,
    }, refresh);
    stop();
    expect(removeChannel).toHaveBeenCalledWith(channel);
  });
});
