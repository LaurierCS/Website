import { howLabel } from '../../../src/components/checkin/door-list-labels';

describe('howLabel', () => {
  it('says how each person got on the list', () => {
    expect(howLabel({ source: 'qr', addedBy: null })).toBe('QR code');
    expect(howLabel({ source: 'typed', addedBy: null })).toBe('Typed the code');
    expect(howLabel({ source: 'import', addedBy: null })).toBe('Imported');
  });

  it('names the exec who added someone by their first name', () => {
    expect(howLabel({ source: 'manual', addedBy: 'Sam Rivera' })).toBe('Added by Sam');
  });

  it('still reads well when the exec is unknown', () => {
    expect(howLabel({ source: 'manual', addedBy: null })).toBe('Added by hand');
  });
});
