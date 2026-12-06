import { create } from 'qrcode';
import { checkinLink, qrPath } from '../../../src/lib/checkin/checkin-link';

describe('checkinLink', () => {
  it('opens the check-in page with the code filled in', () => {
    expect(checkinLink('KQRT')).toBe('https://lauriercs.org/checkin?p=KQRT');
  });
});

describe('qrPath', () => {
  it('draws one square for each dark module of the QR code', () => {
    const { size, data } = create('https://lauriercs.org/checkin?p=KQRT', { errorCorrectionLevel: 'M' }).modules;
    const { size: drawnSize, path } = qrPath('https://lauriercs.org/checkin?p=KQRT');

    expect(drawnSize).toBe(size);
    expect(path.match(/M/g)).toHaveLength(data.filter(Boolean).length);
    // The top-left finder pattern starts in the very first square.
    expect(path.startsWith('M0 0h1v1h-1z')).toBe(true);
  });
});
