import { describe, expect, it } from 'vitest';
import { placeLabel, type PlaceRow } from '../../src/lib/places';

const inPerson: PlaceRow = { format: 'in_person', building_code: null, room: null, location: null };

describe('placeLabel', () => {
  it.each([
    ['a building and a room number', { ...inPerson, building_code: 'BA', room: '201' }, 'BA201'],
    ['a building and a room in words', { ...inPerson, building_code: 'LH', room: '3rd floor staircase' }, 'LH · 3rd floor staircase'],
    ['a building with no room', { ...inPerson, building_code: 'AC' }, 'AC'],
    ['only the old free-text place', { ...inPerson, location: 'Arts 1E1' }, 'Arts 1E1'],
    ['an online event', { ...inPerson, format: 'online' as const, location: 'Discord' }, 'Online'],
    ['nothing known yet', inPerson, null],
  ])('shows %s', (_, place, label) => {
    expect(placeLabel(place)).toBe(label);
  });
});
