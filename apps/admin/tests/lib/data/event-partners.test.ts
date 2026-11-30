import { listPartners, savePartners } from '../../../src/lib/data/event-partners';
import { UnavailableError } from '../../../src/lib/server/errors';
import { installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const EVENT_ID = '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e';
const LWICS = '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f';
const CAREER_CENTRE = '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b';

function saveTable({ upsertError = null, deleteError = null }: { upsertError?: unknown; deleteError?: unknown } = {}) {
  const upsert = vi.fn().mockResolvedValue({ error: upsertError });
  const not = vi.fn().mockResolvedValue({ error: deleteError });
  const eq = vi.fn(() => Object.assign(Promise.resolve({ error: deleteError }), { not }));
  return { table: { upsert, delete: vi.fn(() => ({ eq })) }, upsert, eq, not };
}

describe('listPartners', () => {
  it('returns the partner company ids in order', async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ company_id: LWICS }, { company_id: CAREER_CENTRE }], error: null });
    installV2Supabase({ event_partners: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })) } });

    expect(await listPartners(EVENT_ID)).toEqual([LWICS, CAREER_CENTRE]);
    expect(order).toHaveBeenCalledWith('sort_order');
  });

  it('reports a failed read as unavailable', async () => {
    const order = vi.fn().mockResolvedValue({ data: null, error: { message: 'down' } });
    installV2Supabase({ event_partners: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })) } });

    await expect(listPartners(EVENT_ID)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('savePartners', () => {
  it('writes the partners in order, then removes the ones taken out', async () => {
    const { table, upsert, not } = saveTable();
    installV2Supabase({ event_partners: table });

    await savePartners(EVENT_ID, [CAREER_CENTRE, LWICS]);

    expect(upsert).toHaveBeenCalledWith(
      [
        { event_id: EVENT_ID, company_id: CAREER_CENTRE, sort_order: 0 },
        { event_id: EVENT_ID, company_id: LWICS, sort_order: 1 },
      ],
      { onConflict: 'event_id,company_id' },
    );
    expect(not).toHaveBeenCalledWith('company_id', 'in', `(${CAREER_CENTRE},${LWICS})`);
  });

  it('removes every partner when the list is empty', async () => {
    const { table, upsert, eq, not } = saveTable();
    installV2Supabase({ event_partners: table });

    await savePartners(EVENT_ID, []);

    expect(upsert).not.toHaveBeenCalled();
    expect(eq).toHaveBeenCalledWith('event_id', EVENT_ID);
    expect(not).not.toHaveBeenCalled();
  });

  it('stops before removing anything when the write fails', async () => {
    const { table, eq } = saveTable({ upsertError: { message: 'refused' } });
    installV2Supabase({ event_partners: table });

    await expect(savePartners(EVENT_ID, [LWICS])).rejects.toBeInstanceOf(UnavailableError);
    expect(eq).not.toHaveBeenCalled();
  });
});
