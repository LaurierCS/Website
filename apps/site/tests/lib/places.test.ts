import { describe, expect, it } from 'vitest';
import { mapsEmbed, mapsSearch, placeLabel, type PlaceRow } from '../../src/lib/places';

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

describe('a building on Google Maps', () => {
  it('is searched for at Laurier, both to open and to show on the page', () => {
    const query = encodeURIComponent('Lazaridis Hall, Wilfrid Laurier University, Waterloo');
    expect(mapsSearch('Lazaridis Hall')).toBe(`https://www.google.com/maps/search/?api=1&query=${query}`);
    expect(mapsEmbed('Lazaridis Hall')).toBe(`https://www.google.com/maps?q=${query}&z=16&output=embed`);
  });
});
