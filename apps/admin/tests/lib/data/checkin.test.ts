/** Tests reading and saving an event's check-in, the event check-in is about now, and the code generator. */
import {
  getCheckinEvent,
  getEventCheckin,
  makeCheckinCode,
  newCheckinCode,
  setCheckinEnabled,
  setCheckinFormUrl,
} from '../../../src/lib/data/checkin';
import { UnavailableError } from '../../../src/lib/server/errors';
import { CHECKIN_CODE_LETTERS } from '../../../src/types/attendance';
import { installV2Rpc, installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const EVENT_ID = '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b';
const WINDOW = '["2026-12-10 23:45:00+00","2026-12-11 02:00:00+00")';

function installEventRead(result: Readonly<{ data: unknown; error: unknown }>) {
  const eq = vi.fn(() => ({ maybeSingle: vi.fn().mockResolvedValue(result) }));
  const select = vi.fn(() => ({ eq }));
  installV2Supabase({ events: { select } });
  return { select, eq };
}

function installUpsert(result: Readonly<{ data: unknown; error: unknown }>) {
  const upsert = vi.fn(() => ({ select: vi.fn().mockResolvedValue(result) }));
  installV2Supabase({ event_checkin: { upsert } });
  return upsert;
}

describe('getEventCheckin', () => {
  it('reads the settings and turns the window into ISO times', async () => {
    const { select, eq } = installEventRead({
      data: { checkin_window: WINDOW, event_checkin: { enabled: true, code: 'KQRT', form_url: null } },
      error: null,
    });

    expect(await getEventCheckin(EVENT_ID)).toEqual({
      settings: { enabled: true, code: 'KQRT', formUrl: null },
      window: { opensAt: '2026-12-10T23:45:00+00:00', closesAt: '2026-12-11T02:00:00+00:00' },
    });
    expect(select).toHaveBeenCalledWith('checkin_window, event_checkin(enabled, code, form_url)');
    expect(eq).toHaveBeenCalledWith('id', EVENT_ID);
  });

  it('is off with no code for an event that never had check-in, and has no window with no start time', async () => {
    installEventRead({ data: { checkin_window: 'empty', event_checkin: null }, error: null });

    expect(await getEventCheckin(EVENT_ID)).toEqual({ settings: { enabled: false, code: null, formUrl: null }, window: null });
  });

  it('is null for an event that does not exist, without asking for a bad id', async () => {
    installEventRead({ data: null, error: null });
    expect(await getEventCheckin(EVENT_ID)).toBeNull();

    const { select } = installEventRead({ data: null, error: null });
    expect(await getEventCheckin('not-an-id')).toBeNull();
    expect(select).not.toHaveBeenCalled();
  });

  it('reports saved settings it cannot read, rather than showing them wrong', async () => {
    installEventRead({ data: { checkin_window: WINDOW, event_checkin: { enabled: true, code: 'KILO', form_url: null } }, error: null });
    await expect(getEventCheckin(EVENT_ID)).rejects.toThrow("This event's check-in has saved data the admin can't read.");

    installEventRead({ data: { checkin_window: 'not a range', event_checkin: null }, error: null });
    await expect(getEventCheckin(EVENT_ID)).rejects.toBeInstanceOf(UnavailableError);
  });

  it('reports a failed read as unavailable', async () => {
    installEventRead({ data: null, error: { message: 'boom' } });

    await expect(getEventCheckin(EVENT_ID)).rejects.toThrow("This event's check-in couldn't be loaded.");
  });
});

describe('setCheckinEnabled', () => {
  it('turns check-in on, making a code when the event has none', async () => {
    const upsert = installUpsert({ data: [{ event_id: EVENT_ID }], error: null });

    await setCheckinEnabled(EVENT_ID, true, null);

    expect(upsert).toHaveBeenCalledWith(
      { event_id: EVENT_ID, enabled: true, code: expect.stringMatching(/^[A-Z]{4}$/) },
      { onConflict: 'event_id' },
    );
  });

  it('keeps the code it has, and never touches it when turning off', async () => {
    const upsert = installUpsert({ data: [{ event_id: EVENT_ID }], error: null });

    await setCheckinEnabled(EVENT_ID, true, 'KQRT');
    await setCheckinEnabled(EVENT_ID, false, null);

    expect(upsert).toHaveBeenNthCalledWith(1, { event_id: EVENT_ID, enabled: true }, { onConflict: 'event_id' });
    expect(upsert).toHaveBeenNthCalledWith(2, { event_id: EVENT_ID, enabled: false }, { onConflict: 'event_id' });
  });

  it('counts a write that saved no row as a failure', async () => {
    installUpsert({ data: [], error: null });

    await expect(setCheckinEnabled(EVENT_ID, true, 'KQRT')).rejects.toThrow("Check-in couldn't be turned on.");
  });
});

describe('newCheckinCode', () => {
  it('saves and returns a fresh code', async () => {
    const upsert = installUpsert({ data: [{ event_id: EVENT_ID }], error: null });

    const code = await newCheckinCode(EVENT_ID);

    expect(upsert).toHaveBeenCalledWith({ event_id: EVENT_ID, code }, { onConflict: 'event_id' });
  });

  it('says the current code still works when it fails', async () => {
    installUpsert({ data: null, error: { message: 'boom' } });

    await expect(newCheckinCode(EVENT_ID)).rejects.toThrow("A new code couldn't be made, so the current one still works.");
  });
});

describe('setCheckinFormUrl', () => {
  it('saves the link, or clears it', async () => {
    const upsert = installUpsert({ data: [{ event_id: EVENT_ID }], error: null });

    await setCheckinFormUrl(EVENT_ID, 'https://forms.gle/abc');
    await setCheckinFormUrl(EVENT_ID, null);

    expect(upsert).toHaveBeenNthCalledWith(1, { event_id: EVENT_ID, form_url: 'https://forms.gle/abc' }, { onConflict: 'event_id' });
    expect(upsert).toHaveBeenNthCalledWith(2, { event_id: EVENT_ID, form_url: null }, { onConflict: 'event_id' });
  });

  it('reports a failed save as unavailable', async () => {
    installUpsert({ data: null, error: { message: 'boom' } });

    await expect(setCheckinFormUrl(EVENT_ID, null)).rejects.toThrow("The Google Form link couldn't be saved.");
  });
});

describe('getCheckinEvent', () => {
  const ROW = {
    event_id: EVENT_ID,
    title: 'Hack Night',
    enabled: true,
    state: 'open',
    opens_at: '2026-12-10T23:45:00+00:00',
    closes_at: '2026-12-11T02:00:00+00:00',
  };

  it('reads the open or next event from the database function', async () => {
    const rpc = installV2Rpc({ data: [ROW], error: null });

    expect(await getCheckinEvent()).toEqual({
      eventId: EVENT_ID,
      title: 'Hack Night',
      enabled: true,
      state: 'open',
      opensAt: ROW.opens_at,
      closesAt: ROW.closes_at,
    });
    expect(rpc).toHaveBeenCalledWith('checkin_event');
  });

  it('is null when nothing is coming up', async () => {
    installV2Rpc({ data: [], error: null });

    expect(await getCheckinEvent()).toBeNull();
  });

  it('reports a failed call, or an answer it cannot read, as unavailable', async () => {
    installV2Rpc({ data: null, error: { message: 'boom' } });
    await expect(getCheckinEvent()).rejects.toThrow("Today's check-in couldn't be loaded.");

    installV2Rpc({ data: [{ ...ROW, state: 'later' }], error: null });
    await expect(getCheckinEvent()).rejects.toThrow("Today's check-in couldn't be read.");
  });
});

describe('makeCheckinCode', () => {
  it('only ever uses the allowed letters', () => {
    for (let run = 0; run < 200; run += 1) {
      const code = makeCheckinCode();
      expect(code).toHaveLength(4);
      expect([...code].every((letter) => CHECKIN_CODE_LETTERS.includes(letter))).toBe(true);
      expect(code).not.toMatch(/[ILO]/);
    }
  });

  it('throws away bytes that would make some letters likelier than others', () => {
    // 23 letters fit 11 times into 256, so bytes from 253 up are skipped; 0, 1, 2 and 22 are A, B, C and Z.
    const bytes = [255, 0, 253, 1, 2, 254, 22, 0];
    const code = makeCheckinCode((buffer) => {
      buffer.set(bytes.slice(0, buffer.length));
      return buffer;
    });

    expect(code).toBe('ABCZ');
  });
});
