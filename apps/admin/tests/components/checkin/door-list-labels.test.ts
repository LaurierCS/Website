import { howLabel } from '../../../src/components/checkin/door-list-labels';

describe('howLabel', () => {
  it('says how each person got on the list', () => {
    expect(howLabel({ source: 'qr', addedBy: null })).toBe('QR Code');
    expect(howLabel({ source: 'typed', addedBy: null })).toBe('Link');
    expect(howLabel({ source: 'import', addedBy: null })).toBe('Imported');
  });

  it('names the exec who added someone by their display name', () => {
    expect(howLabel({ source: 'manual', addedBy: 'Nutsogreat' })).toBe('Admin: Nutsogreat');
  });

  it('still reads well when the exec is unknown', () => {
    expect(howLabel({ source: 'manual', addedBy: null })).toBe('Admin');
  });
});
