import { rangeBetween } from '../../../src/lib/ui/selection';

const SHOWN = ['a', 'b', 'c', 'd', 'e'];

describe('rangeBetween', () => {
  it('gives everything from the first press to the second, both included', () => {
    expect(rangeBetween(SHOWN, 'b', 'd')).toEqual(['b', 'c', 'd']);
  });

  it('works backwards too', () => {
    expect(rangeBetween(SHOWN, 'e', 'c')).toEqual(['c', 'd', 'e']);
  });

  it('gives just the pressed one when the first is no longer shown', () => {
    expect(rangeBetween(SHOWN, 'gone', 'c')).toEqual(['c']);
  });
});
