import { UnavailableError } from '../../../src/lib/server/errors';
import { listHosts, listSpeakerLinks, saveHosts, setGuestEvents } from '../../../src/lib/data/event-hosts';
import { STORAGE_BASE, installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');
const EVENT_ID = '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e';
const TEAM_ID = '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4e5f';
const GUEST_ID = '3e9c2f5d-0d7b-4e8c-9f6d-1a2b3c4d5e6f';
const HOST_ID = '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f';

describe('listHosts', () => {
  it('maps joined team and guest rows to display cards', async () => {
    const rows = [
      { id: HOST_ID, event_id: EVENT_ID, team_id: TEAM_ID, guest_id: null, sort_order: 0, team: { id: TEAM_ID, name: 'Ada', role: 'President', picture_path: 'ada.png', is_public: false }, guests: null },
      { id: '4f0d3a6e-1e8c-4f9d-8a7e-2b3c4d5e6f70', event_id: EVENT_ID, team_id: null, guest_id: GUEST_ID, sort_order: 1, team: null, guests: { id: GUEST_ID, name: 'Grace', title: 'Engineer', picture_path: 'grace.png', companies: { name: 'LCS', colour: '#111111', logo_path: 'logo.png' } } },
    ];
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order: vi.fn().mockResolvedValue({ data: rows, error: null }) })) })) } });
    const hosts = await listHosts(EVENT_ID);
    expect(hosts).toMatchObject([{ kind: 'team', name: 'Ada', isPublic: false, pictureUrl: `${STORAGE_BASE}/team-images/ada.png` }, { kind: 'guest', name: 'Grace', company: { logoUrl: `${STORAGE_BASE}/company-logos/logo.png` } }]);
  });
  it('lists team-only and guest-only rows', async () => {
    const team = { id: HOST_ID, event_id: EVENT_ID, team_id: TEAM_ID, guest_id: null, sort_order: 0, team: { id: TEAM_ID, name: 'Ada', role: 'President', picture_path: null, is_public: true }, guests: null };
    const guest = { id: HOST_ID, event_id: EVENT_ID, team_id: null, guest_id: GUEST_ID, sort_order: 0, team: null, guests: { id: GUEST_ID, name: 'Grace', title: null, picture_path: null, companies: null } };
    const order = vi.fn().mockResolvedValueOnce({ data: [team], error: null }).mockResolvedValueOnce({ data: [guest], error: null });
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })) } });
    await expect(listHosts(EVENT_ID)).resolves.toMatchObject([{ kind: 'team' }]);
    await expect(listHosts(EVENT_ID)).resolves.toMatchObject([{ kind: 'guest' }]);
  });
  it('skips a row with no joined team member or guest', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const row = { id: HOST_ID, event_id: EVENT_ID, team_id: TEAM_ID, guest_id: null, sort_order: 0, team: null, guests: null };
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order: vi.fn().mockResolvedValue({ data: [row], error: null }) })) })) } });
    await expect(listHosts(EVENT_ID)).resolves.toEqual([]); expect(warn).toHaveBeenCalled(); warn.mockRestore();
  });

  it('skips an invalid joined row', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order: vi.fn().mockResolvedValue({ data: [{ id: HOST_ID }], error: null }) })) })) } });
    expect(await listHosts(EVENT_ID)).toEqual([]); expect(warn).toHaveBeenCalled(); warn.mockRestore();
  });
});

describe('saveHosts', () => {
  it('deletes missing rows before upserting ordered team and guest rows', async () => {
    const remove = vi.fn().mockResolvedValue({ error: null }); const upsert = vi.fn().mockResolvedValue({ error: null });
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ data: [{ team_id: '4f0d3a6e-1e8c-4f9d-8a7e-2b3c4d5e6f70', guest_id: null }], error: null }) })), delete: vi.fn(() => ({ eq: vi.fn(() => ({ eq: remove })) })), upsert } });
    await saveHosts(EVENT_ID, [{ kind: 'guest', guestId: GUEST_ID }, { kind: 'team', teamId: TEAM_ID }]);
    expect(remove).toHaveBeenCalledBefore(upsert); expect(upsert).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ guest_id: GUEST_ID, sort_order: 0 })]), { onConflict: 'event_id,guest_id' }); expect(upsert).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ team_id: TEAM_ID, sort_order: 1 })]), { onConflict: 'event_id,team_id' });
  });
  it('uses list indexes when reordered across both kinds', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ data: [], error: null }) })), upsert } });
    await saveHosts(EVENT_ID, [{ kind: 'guest', guestId: GUEST_ID }, { kind: 'team', teamId: TEAM_ID }]);
    expect(upsert).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ guest_id: GUEST_ID, sort_order: 0 })]), { onConflict: 'event_id,guest_id' });
    expect(upsert).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ team_id: TEAM_ID, sort_order: 1 })]), { onConflict: 'event_id,team_id' });
  });
  it('throws UnavailableError on delete failure', async () => {
    const remove = vi.fn().mockResolvedValue({ error: { message: 'no' } });
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ data: [{ team_id: TEAM_ID, guest_id: null }], error: null }) })), delete: vi.fn(() => ({ eq: vi.fn(() => ({ eq: remove })) })) } });
    await expect(saveHosts(EVENT_ID, [])).rejects.toBeInstanceOf(UnavailableError);
  });
  it('throws UnavailableError on upsert failure', async () => {
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ data: [], error: null }) })), upsert: vi.fn().mockResolvedValue({ error: { message: 'no' } }) } });
    await expect(saveHosts(EVENT_ID, [{ kind: 'guest', guestId: GUEST_ID }])).rejects.toBeInstanceOf(UnavailableError);
  });

  it('deletes every row for an empty list', async () => {
    const remove = vi.fn().mockResolvedValue({ error: null });
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ data: [{ team_id: TEAM_ID, guest_id: null }], error: null }) })), delete: vi.fn(() => ({ eq: vi.fn(() => ({ eq: remove })) })) } });
    await saveHosts(EVENT_ID, []); expect(remove).toHaveBeenCalled();
  });
  it('reports failed saves as unavailable', async () => {
    installV2Supabase({ event_hosts: { select: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ data: [], error: null }) })), upsert: vi.fn().mockResolvedValue({ error: { message: 'no' } }) } });
    await expect(saveHosts(EVENT_ID, [{ kind: 'team', teamId: TEAM_ID }])).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('speaker links and guest events', () => {
  it('lists guest speaker links', async () => {
    const not = vi.fn().mockResolvedValue({ data: [{ event_id: EVENT_ID, guest_id: GUEST_ID }], error: null }); installV2Supabase({ event_hosts: { select: vi.fn(() => ({ not })) } });
    expect(await listSpeakerLinks()).toEqual([{ eventId: EVENT_ID, guestId: GUEST_ID }]);
  });
  it('adds and removes guest event links', async () => {
    const OTHER = '4f0d3a6e-1e8c-4f9d-8a7e-2b3c4d5e6f70'; const NEW = '5a1e4b7f-2f9d-4a0e-9b8f-3c4d5e6f7a81'; const insert = vi.fn().mockResolvedValue({ error: null }); const takeOff = vi.fn().mockResolvedValue({ error: null });
    const select = vi.fn((columns: string) => columns === 'event_id' ? { eq: vi.fn().mockResolvedValue({ data: [{ event_id: OTHER }], error: null }) } : { eq: vi.fn(() => ({ order: vi.fn(() => ({ limit: vi.fn().mockResolvedValue({ data: [], error: null }) })) })) });
    installV2Supabase({ event_hosts: { select, insert, delete: vi.fn(() => ({ eq: vi.fn(() => ({ in: takeOff })) })) } }); await setGuestEvents(GUEST_ID, [NEW]); expect(insert).toHaveBeenCalled(); expect(takeOff).toHaveBeenCalledWith('event_id', [OTHER]);
  });
});
