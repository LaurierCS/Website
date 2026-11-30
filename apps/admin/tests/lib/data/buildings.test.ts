import { listBuildings } from '../../../src/lib/data/buildings';
import { UnavailableError } from '../../../src/lib/server/errors';
import { installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

describe('listBuildings', () => {
  it('returns the buildings by name', async () => {
    const order = vi.fn().mockResolvedValue({
      data: [
        { code: 'BA', name: 'Bricker Academic Building' },
        { code: 'LH', name: 'Lazaridis Hall' },
      ],
      error: null,
    });
    installV2Supabase({ buildings: { select: vi.fn(() => ({ order })) } });

    expect(await listBuildings()).toEqual([
      { code: 'BA', name: 'Bricker Academic Building' },
      { code: 'LH', name: 'Lazaridis Hall' },
    ]);
    expect(order).toHaveBeenCalledWith('name');
  });

  it('leaves out a row with a code that is not upper-case letters', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const order = vi.fn().mockResolvedValue({ data: [{ code: 'ba', name: 'Bricker' }], error: null });
    installV2Supabase({ buildings: { select: vi.fn(() => ({ order })) } });

    expect(await listBuildings()).toEqual([]);
    expect(warn).toHaveBeenCalledWith('buildings.row_skipped', { code: 'ba', problems: ['code'] });
  });

  it('reports a failed read as unavailable, not as no buildings', async () => {
    const order = vi.fn().mockResolvedValue({ data: null, error: { message: 'down' } });
    installV2Supabase({ buildings: { select: vi.fn(() => ({ order })) } });

    await expect(listBuildings()).rejects.toBeInstanceOf(UnavailableError);
  });
});
