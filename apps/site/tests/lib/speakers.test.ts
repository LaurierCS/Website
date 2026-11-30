import { describe, expect, it } from 'vitest';
import {
  firstName,
  speakerCompanies,
  toEditionEvent,
  toSpeaker,
  type EditionEvent,
  type SpeakerUrls,
} from '../../src/lib/speakers';

/** Stands in for the buckets: a path becomes an address under the bucket it's in. */
const URLS: SpeakerUrls = {
  headshot: (path) => `guest-photos/${path}`,
  logo: (path) => `company-logos/${path}`,
  photo: (path) => `event-photos/${path}`,
  poster: (path) => `event-media/${path}`,
};

const host = (guest: Record<string, unknown> = {}) => ({
  sort_order: 1,
  guests: {
    name: 'Sam Lee',
    title: 'Software Engineer',
    picture_path: 'sam.jpg',
    link_url: 'https://www.linkedin.com/in/samlee/',
    companies: { name: 'Google', colour: '#4285f4', logo_path: 'google.png' },
    photo_guests: [],
    ...guest,
  },
});

const EVENT: EditionEvent = { edition: 'Fall 2026', room: 'LH3094', posterPath: 'mtp/poster.png', hosts: [] };

describe('toEditionEvent', () => {
  it('reads the event into its term and room, keeping its hosts for toSpeaker', () => {
    const hosts = [host()];
    const place = { format: 'in_person', building_code: 'LH', room: '3094', location: null };
    const row = { date: '2026-11-19', ...place, poster_path: 'mtp/poster.png', event_hosts: hosts };
    expect(toEditionEvent(row)).toEqual({ ...EVENT, hosts });
  });

  it('has no room when the event has none, and is null without a date', () => {
    const place = { format: 'in_person', building_code: null, room: null, location: '  ' };
    const row = { date: '2026-11-19', ...place, poster_path: null, event_hosts: [] };
    expect(toEditionEvent(row)?.room).toBeNull();
    expect(toEditionEvent({ ...row, date: 'soon' })).toBeNull();
  });
});

describe('toSpeaker', () => {
  it('reads a guest host into a speaker, with their company and the addresses of their pictures', () => {
    expect(toSpeaker(host(), EVENT, URLS)).toEqual({
      name: 'Sam Lee',
      role: 'Software Engineer',
      company: 'Google',
      linkedin: 'https://www.linkedin.com/in/samlee/',
      website: null,
      photo: 'guest-photos/sam.jpg',
      eventPhoto: 'event-media/mtp/poster.png',
      logo: 'company-logos/google.png',
      cardLogo: 'company-logos/google.png',
      colour: '#4285f4',
    });
  });

  it("uses the company's card logo on the back of the card when one is framed for it", () => {
    const companies = { name: 'Google', colour: '#4285f4', logo_path: 'google.png', card_logo_path: 'google-wide.png' };
    const speaker = toSpeaker(host({ companies }), EVENT, URLS);

    expect(speaker?.logo).toBe('company-logos/google.png');
    expect(speaker?.cardLogo).toBe('company-logos/google-wide.png');
  });

  it('puts their first tagged photo on the print instead of the poster', () => {
    const photo_guests = [
      { sort_order: 2, photos: { path: 'mtp/later.jpg' } },
      { sort_order: 1, photos: { path: 'mtp/stage.jpg' } },
    ];
    expect(toSpeaker(host({ photo_guests }), EVENT, URLS)?.eventPhoto).toBe('event-photos/mtp/stage.jpg');
  });

  it('treats a link that is not on LinkedIn as their website, and drops a broken one', () => {
    const site = toSpeaker(host({ link_url: 'https://sam.dev' }), EVENT, URLS);
    expect([site?.linkedin, site?.website]).toEqual([null, 'https://sam.dev']);
    const broken = toSpeaker(host({ link_url: 'not a link' }), EVENT, URLS);
    expect([broken?.linkedin, broken?.website]).toEqual([null, null]);
  });

  it.each([
    ['a team member hosting (no guest)', { sort_order: 1, guests: null }],
    ['no company', host({ companies: null })],
    [
      'a company colour that is not a hex colour',
      host({ companies: { name: 'X', colour: 'blue', logo_path: 'x.png' } }),
    ],
    ['no title', host({ title: ' ' })],
    ['no headshot', host({ picture_path: null })],
  ])('is null for %s', (_case, row) => {
    expect(toSpeaker(row, EVENT, URLS)).toBeNull();
  });

  it('is null with no tagged photo and no poster to fall back on', () => {
    expect(toSpeaker(host(), { ...EVENT, posterPath: null }, URLS)).toBeNull();
  });
});

describe('speakerCompanies', () => {
  it('lists each company once, in the order they first appear', () => {
    const rbc = host({ companies: { name: 'RBC', colour: '#005daa', logo_path: 'rbc.png' } });
    const speakers = [host(), rbc, host()].flatMap((row) => toSpeaker(row, EVENT, URLS) ?? []);
    expect(speakerCompanies(speakers)).toEqual(['Google', 'RBC']);
  });
});

describe('firstName', () => {
  it("is a speaker's first name, for short labels", () => {
    const [speaker] = [host()].flatMap((row) => toSpeaker(row, EVENT, URLS) ?? []);
    expect(speaker && firstName({ ...speaker, name: 'Nicole Freij Camacho' })).toBe('Nicole');
  });
});
