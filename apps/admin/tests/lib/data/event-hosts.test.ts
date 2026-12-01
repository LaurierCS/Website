import { UnavailableError } from '../../../src/lib/server/errors';
import { listHosts, listSpeakerLinks, saveHosts, setGuestEvents } from '../../../src/lib/data/event-hosts';
import { installV2Supabase, STORAGE_BASE } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const EVENT_ID = '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e';
const TEAM_ID = '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4e5f';
const GUEST_ID = '3e9c2f5d-0d7b-4e8c-9f6d-1a2b3c4d5e6f';
const OTHER_GUEST = '4f0d3a6e-1e8c-4f9d-8a7e-2b3c4d5e6f70';

const GUEST_ROW = {
  team_id: null,
  guest_id: GUEST_ID,
  team: null,
  guests: { id: GUEST_ID, name: 'Alex Astrum', title: 'Sr. Developer Relations Engineer', picture_path: 'alex.jpg', companies: { name: 'Google', colour: '#4285f4' } },
};
const TEAM_ROW = {
  team_id: TEAM_ID,
  guest_id: null,
  team: { id: TEAM_ID, name: 'Michelle Chala', role: 'President', picture_path: null },
  guests: null,
};

function readTable(result: unknown) {
  const order = vi.fn().mockResolvedValue(result);
  return { table: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })) }, order };
}

/** An `event_hosts` table for saving: upserts and the removals after them, each recorded. */
function saveTable({ upsertError = null, deleteError = null }: { upsertError?: unknown; deleteError?: unknown } = {}) {
  const upsert = vi.fn().mockResolvedValue({ error: upsertError });
  const keptOut = vi.fn().mockResolvedValue({ error: deleteError });
  // `.not(column, 'is', null)` can be awaited as it is (remove everyone of that kind) or narrowed once more.
  const notNull = vi.fn(() => Object.assign(Promise.resolve({ error: deleteError }), { not: keptOut }));
  const eq = vi.fn(() => ({ not: notNull }));
  return { table: { upsert, delete: vi.fn(() => ({ eq })) }, upsert, notNull, keptOut };
}

describe('listHosts', () => {
  it('reads each speaker with who they are, in order', async () => {
    const { table, order } = readTable({ data: [GUEST_ROW, TEAM_ROW], error: null });
    installV2Supabase({ event_hosts: table });

    expect(await listHosts(EVENT_ID)).toEqual([
      {
        kind: 'guest',
        personId: GUEST_ID,
        name: 'Alex Astrum',
        subtitle: 'Sr. Developer Relations Engineer · Google',
        pictureUrl: `${STORAGE_BASE}/guest-photos/alex.jpg`,
        colour: '#4285f4',
      },
      { kind: 'team', personId: TEAM_ID, name: 'Michelle Chala', subtitle: 'President', pictureUrl: null, colour: null },
    ]);
    expect(order).toHaveBeenCalledWith('sort_order');
  });

  it.each([
    ['no person', { team_id: null, guest_id: null, team: null, guests: null }],
    ['a person who is not the one the row names', { ...GUEST_ROW, guest_id: OTHER_GUEST }],
    ['both a guest and a team member', { ...GUEST_ROW, team_id: TEAM_ID, team: TEAM_ROW.team }],
  ])('leaves out a row with %s, and logs it', async (_, badRow) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { table } = readTable({ data: [badRow, TEAM_ROW], error: null });
    installV2Supabase({ event_hosts: table });

    expect((await listHosts(EVENT_ID)).map((host) => host.name)).toEqual(['Michelle Chala']);
    expect(warn).toHaveBeenCalledWith('event_hosts.row_skipped', { problem: 'person' });
  });

  it('reports a failed read as unavailable, not as no speakers', async () => {
    const { table } = readTable({ data: null, error: { message: 'down' } });
    installV2Supabase({ event_hosts: table });

    await expect(listHosts(EVENT_ID)).rejects.toBeInstanceOf(UnavailableError);
  });

  it('has no speakers for an id that is not an id, without asking Supabase', async () => {
    const from = installV2Supabase({});
    expect(await listHosts('not-a-uuid')).toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });
});

describe('saveHosts', () => {
  it('writes guests and team members in their order, then removes whoever was taken out', async () => {
    const { table, upsert, keptOut } = saveTable();
    installV2Supabase({ event_hosts: table });

    await saveHosts(EVENT_ID, [
      { kind: 'team', personId: TEAM_ID },
      { kind: 'guest', personId: GUEST_ID },
      { kind: 'guest', personId: OTHER_GUEST },
    ]);

    expect(upsert).toHaveBeenCalledWith(
      [
        { event_id: EVENT_ID, sort_order: 1, guest_id: GUEST_ID },
        { event_id: EVENT_ID, sort_order: 2, guest_id: OTHER_GUEST },
      ],
      { onConflict: 'event_id,guest_id' },
    );
    expect(upsert).toHaveBeenCalledWith([{ event_id: EVENT_ID, sort_order: 0, team_id: TEAM_ID }], { onConflict: 'event_id,team_id' });
    expect(keptOut).toHaveBeenCalledWith('guest_id', 'in', `(${GUEST_ID},${OTHER_GUEST})`);
    expect(keptOut).toHaveBeenCalledWith('team_id', 'in', `(${TEAM_ID})`);
  });

  it('removes everyone when the list is empty', async () => {
    const { table, upsert, notNull, keptOut } = saveTable();
    installV2Supabase({ event_hosts: table });

    await saveHosts(EVENT_ID, []);

    expect(upsert).not.toHaveBeenCalled();
    expect(notNull).toHaveBeenCalledWith('guest_id', 'is', null);
    expect(notNull).toHaveBeenCalledWith('team_id', 'is', null);
    expect(keptOut).not.toHaveBeenCalled();
  });

  it('stops before removing anyone when the write fails', async () => {
    const { table, notNull } = saveTable({ upsertError: { message: 'refused' } });
    installV2Supabase({ event_hosts: table });

    await expect(saveHosts(EVENT_ID, [{ kind: 'guest', personId: GUEST_ID }])).rejects.toThrow("The event's speakers couldn't be saved.");
    expect(notNull).not.toHaveBeenCalled();
  });

  it('reports a refused removal as unavailable', async () => {
    const { table } = saveTable({ deleteError: { message: 'refused' } });
    installV2Supabase({ event_hosts: table });

    await expect(saveHosts(EVENT_ID, [{ kind: 'guest', personId: GUEST_ID }])).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('listSpeakerLinks', () => {
  it('lists which guest speaks at which event', async () => {
    const not = vi.fn().mockResolvedValue({ data: [{ event_id: EVENT_ID, guest_id: GUEST_ID }], error: null });
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ not })) } });

    expect(await listSpeakerLinks()).toEqual([{ eventId: EVENT_ID, guestId: GUEST_ID }]);
    expect(not).toHaveBeenCalledWith('guest_id', 'is', null);
  });

  it('reports a failed read as unavailable', async () => {
    const not = vi.fn().mockResolvedValue({ data: null, error: { message: 'down' } });
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ not })) } });

    await expect(listSpeakerLinks()).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('setGuestEvents', () => {
  const OTHER_EVENT = '4f0d3a6e-1e8c-4f9d-8a7e-2b3c4d5e6f70';
  const NEW_EVENT = '5a1e4b7f-2f9d-4a0e-9b8f-3c4d5e6f7a81';

  /** An `event_hosts` table where the guest speaks at `current`, recording what is added and taken off. */
  function hostsTable(current: readonly string[], removeError: unknown = null) {
    const insert = vi.fn().mockResolvedValue({ error: null });
    const takeOff = vi.fn().mockResolvedValue({ error: removeError });
    const select = vi.fn((columns: string) =>
      columns === 'event_id'
        ? { eq: vi.fn().mockResolvedValue({ data: current.map((id) => ({ event_id: id })), error: null }) }
        : { eq: vi.fn(() => ({ order: vi.fn(() => ({ limit: vi.fn().mockResolvedValue({ data: [], error: null }) })) })) },
    );
    installV2Supabase({ event_hosts: { select, insert, delete: vi.fn(() => ({ eq: vi.fn(() => ({ in: takeOff })) })) } });
    return { insert, takeOff };
  }

  it('adds the guest to new events and takes them off the ones no longer wanted', async () => {
    const { insert, takeOff } = hostsTable([EVENT_ID, OTHER_EVENT]);

    await setGuestEvents(GUEST_ID, [EVENT_ID, NEW_EVENT]);

    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ event_id: NEW_EVENT, guest_id: GUEST_ID }));
    expect(takeOff).toHaveBeenCalledWith('event_id', [OTHER_EVENT]);
  });

  it('changes nothing when the events are the same', async () => {
    const { insert, takeOff } = hostsTable([EVENT_ID]);

    await setGuestEvents(GUEST_ID, [EVENT_ID]);

    expect(insert).not.toHaveBeenCalled();
    expect(takeOff).not.toHaveBeenCalled();
  });

  it('reports a failed removal as unavailable', async () => {
    hostsTable([EVENT_ID], { message: 'refused' });

    await expect(setGuestEvents(GUEST_ID, [])).rejects.toThrow("Their events couldn't all be saved.");
  });
});
