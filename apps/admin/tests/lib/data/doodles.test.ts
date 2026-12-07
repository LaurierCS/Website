/** Tests reading the doodle board, taking strokes off, and watching it live. */
import { clearBoard, getBoard, STROKES_SHOWN, undoRecentStrokes, watchBoard } from '../../../src/lib/data/doodles';
import { UnavailableError } from '../../../src/lib/server/errors';
import { installV2Rpc, installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const PINK_LINE = { id: 2, tool: 'line', color: 'pink', size: 4, points: [0, 0, 1000, 1000] };
const ERASER = { id: 1, tool: 'eraser', color: null, size: 12, points: [500, 500] };

describe('getBoard', () => {
  function installBoard(result: Readonly<{ data: unknown; error: unknown; count?: number | null }>) {
    const limit = vi.fn().mockResolvedValue(result);
    const order = vi.fn(() => ({ limit }));
    const select = vi.fn(() => ({ order }));
    installV2Supabase({ doodle_strokes: { select } });
    return { select, order, limit };
  }

  it('reads the newest strokes and gives them oldest first, with the total on the board', async () => {
    const { select, order, limit } = installBoard({ data: [PINK_LINE, ERASER], error: null, count: 2412 });

    expect(await getBoard()).toEqual({ strokes: [ERASER, PINK_LINE], total: 2412 });
    expect(select).toHaveBeenCalledWith(expect.any(String), { count: 'exact' });
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(STROKES_SHOWN);
  });

  it('leaves out a stroke it cannot draw and logs it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    installBoard({ data: [PINK_LINE, { ...ERASER, id: 9, color: 'pink' }], error: null, count: 2 });

    expect((await getBoard()).strokes).toEqual([PINK_LINE]);
    expect(warn).toHaveBeenCalledWith('doodle_strokes.row_skipped', expect.objectContaining({ id: 9 }));
  });

  it('reports a failed read as unavailable', async () => {
    installBoard({ data: null, error: { message: 'boom' } });

    await expect(getBoard()).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('undoRecentStrokes and clearBoard', () => {
  it('return how many strokes came off', async () => {
    const rpc = installV2Rpc({ data: 12, error: null });
    expect(await undoRecentStrokes()).toBe(12);
    expect(rpc).toHaveBeenCalledWith('undo_recent_strokes');

    installV2Rpc({ data: 412, error: null });
    expect(await clearBoard()).toBe(412);
  });

  it('report a refusal as unavailable', async () => {
    installV2Rpc({ data: null, error: { message: 'denied' } });
    await expect(undoRecentStrokes()).rejects.toThrow("The last 10 minutes couldn't be undone.");
    await expect(clearBoard()).rejects.toThrow("The board couldn't be cleared.");
  });
});

describe('watchBoard', () => {
  function installChannel() {
    const handlers = new Map<string, (change: { new: unknown }) => void>();
    const channel = {
      on: vi.fn((_kind: string, filter: { event: string }, handler: (change: { new: unknown }) => void) => {
        handlers.set(filter.event, handler);
        return channel;
      }),
      subscribe: vi.fn(() => channel),
    };
    const removeChannel = vi.fn().mockResolvedValue('ok');
    installV2Supabase({}, { channel: vi.fn(() => channel), removeChannel });
    return { handlers, channel, removeChannel };
  }

  it('reports each new stroke, and that strokes came off, until stopped', () => {
    const { handlers, channel, removeChannel } = installChannel();
    const listener = { onDrawn: vi.fn(), onRemoved: vi.fn() };

    const stop = watchBoard(listener);
    handlers.get('INSERT')?.({ new: PINK_LINE });
    handlers.get('DELETE')?.({ new: {} });

    expect(listener.onDrawn).toHaveBeenCalledWith(PINK_LINE);
    expect(listener.onRemoved).toHaveBeenCalled();
    stop();
    expect(removeChannel).toHaveBeenCalledWith(channel);
  });

  it('skips a new stroke it cannot draw', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { handlers } = installChannel();
    const listener = { onDrawn: vi.fn(), onRemoved: vi.fn() };

    watchBoard(listener);
    handlers.get('INSERT')?.({ new: { ...PINK_LINE, size: 99 } });

    expect(listener.onDrawn).not.toHaveBeenCalled();
  });
});
