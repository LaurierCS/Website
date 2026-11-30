import { listTopics, saveTopics } from '../../../src/lib/data/event-topics';
import { UnavailableError } from '../../../src/lib/server/errors';
import { installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const EVENT_ID = '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e';
const FIRST = '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f';
const SECOND = '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b';
const NEW_ID = '3e9c2f5a-0d7b-4a8e-9f6c-1d2e3f4a5b6c';

function readTable(result: { data: unknown; error: unknown }) {
  const order = vi.fn().mockResolvedValue(result);
  return { select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })) };
}

/** The table as `saveTopics` uses it: one upsert, then a delete of the rest, with what each was called with. */
function saveTable({ upsertError = null, deleteError = null }: { upsertError?: unknown; deleteError?: unknown } = {}) {
  const upsert = vi.fn().mockResolvedValue({ error: upsertError });
  const not = vi.fn().mockResolvedValue({ error: deleteError });
  const eq = vi.fn(() => Object.assign(Promise.resolve({ error: deleteError }), { not }));
  const remove = vi.fn(() => ({ eq }));
  return { table: { upsert, delete: remove }, upsert, eq, not };
}

describe('listTopics', () => {
  it("returns the event's topics in order", async () => {
    installV2Supabase({
      event_topics: readTable({
        data: [
          { id: FIRST, event_id: EVENT_ID, text: 'Breaking into the tech industry', icon: 'door-open', sort_order: 0 },
          { id: SECOND, event_id: EVENT_ID, text: 'Standing out in the job market', icon: null, sort_order: 1 },
        ],
        error: null,
      }),
    });

    expect(await listTopics(EVENT_ID)).toEqual([
      { id: FIRST, eventId: EVENT_ID, text: 'Breaking into the tech industry', icon: 'door-open', sortOrder: 0 },
      { id: SECOND, eventId: EVENT_ID, text: 'Standing out in the job market', icon: null, sortOrder: 1 },
    ]);
  });

  it('leaves out a topic with an icon name that is not a Lucide name', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    installV2Supabase({
      event_topics: readTable({ data: [{ id: FIRST, event_id: EVENT_ID, text: 'Hi', icon: 'Door Open', sort_order: 0 }], error: null }),
    });

    expect(await listTopics(EVENT_ID)).toEqual([]);
  });

  it('reports a failed read as unavailable', async () => {
    installV2Supabase({ event_topics: readTable({ data: null, error: { message: 'down' } }) });

    await expect(listTopics(EVENT_ID)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('saveTopics', () => {
  beforeEach(() => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue(NEW_ID);
  });

  it('writes the list in order, giving new topics an id, then deletes the ones taken out', async () => {
    const { table, upsert, eq, not } = saveTable();
    installV2Supabase({ event_topics: table });

    await saveTopics(EVENT_ID, [
      { id: SECOND, text: ' Life as a software engineer ', icon: 'code-xml' },
      { id: null, text: 'Industry trends', icon: null },
    ]);

    expect(upsert).toHaveBeenCalledWith(
      [
        { id: SECOND, event_id: EVENT_ID, text: 'Life as a software engineer', icon: 'code-xml', sort_order: 0 },
        { id: NEW_ID, event_id: EVENT_ID, text: 'Industry trends', icon: null, sort_order: 1 },
      ],
      { onConflict: 'id' },
    );
    expect(eq).toHaveBeenCalledWith('event_id', EVENT_ID);
    expect(not).toHaveBeenCalledWith('id', 'in', `(${SECOND},${NEW_ID})`);
  });

  it('deletes every topic when the list is empty, without writing any', async () => {
    const { table, upsert, eq, not } = saveTable();
    installV2Supabase({ event_topics: table });

    await saveTopics(EVENT_ID, []);

    expect(upsert).not.toHaveBeenCalled();
    expect(eq).toHaveBeenCalledWith('event_id', EVENT_ID);
    expect(not).not.toHaveBeenCalled();
  });

  it('stops before deleting anything when the write fails', async () => {
    const { table, eq } = saveTable({ upsertError: { message: 'refused' } });
    installV2Supabase({ event_topics: table });

    await expect(saveTopics(EVENT_ID, [{ id: FIRST, text: 'One', icon: null }])).rejects.toBeInstanceOf(UnavailableError);
    expect(eq).not.toHaveBeenCalled();
  });

  it('reports a failed delete as unavailable', async () => {
    const { table } = saveTable({ deleteError: { message: 'refused' } });
    installV2Supabase({ event_topics: table });

    await expect(saveTopics(EVENT_ID, [{ id: FIRST, text: 'One', icon: null }])).rejects.toBeInstanceOf(UnavailableError);
  });
});
