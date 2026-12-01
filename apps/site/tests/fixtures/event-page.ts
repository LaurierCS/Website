/** An event page's row as Supabase sends it, and the addresses its pictures and files get, for tests. */
import type { EventPageUrls } from '../../src/lib/event-page';

export const URLS: EventPageUrls = {
  poster: (path) => `https://cdn.test/posters/${path}`,
  document: (path) => `https://cdn.test/files/${path}`,
  headshot: (path) => `https://cdn.test/guests/${path}`,
  logo: (path) => `https://cdn.test/logos/${path}`,
  photo: (path) => `https://cdn.test/photos/${path}`,
};

const STRIPE = { name: 'Stripe', colour: '#635bff', logo_path: 'stripe.png', card_logo_path: 'stripe-wide.png', link: null };
const RBC = { name: 'RBC', colour: '#005daa', logo_path: 'rbc.png', card_logo_path: null, link: null };

/** A row of the photos table, chosen for its event's page unless the overrides say otherwise. */
export function photoRow(path: string, sortOrder: number, overrides: Record<string, unknown> = {}) {
  return { path, alt: null, width: 1600, height: 1200, sort_order: sortOrder, on_event_page: true, ...overrides };
}

/** Meet the Pros in a room, with two speakers, a partner, two resources and the edition before it. */
export function eventRow(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'meet-the-pros-2026',
    title: 'Meet the Pros',
    description: 'Bring **questions**.',
    date: '2026-11-19',
    start_time: '19:30:00',
    end_time: '21:30:00',
    category: 'meet_the_pros',
    format: 'in_person',
    building_code: 'LH',
    room: '3094',
    location: null,
    meeting_url: null,
    stream_url: 'https://youtube.com/live/abc',
    highlights: ['food', 'speaker_series'],
    dress_code: 'Business casual',
    primary_colour: '#FF9770',
    secondary_colour: null,
    poster_path: 'mtp/poster.png',
    buildings: { name: 'Lazaridis Hall' },
    photos: [],
    event_topics: [
      { text: 'Standing out in the job market', icon: null, sort_order: 1 },
      { text: 'Breaking into tech', icon: 'door-open', sort_order: 0 },
    ],
    event_partners: [
      {
        sort_order: 0,
        companies: { name: 'LWICS', colour: '#ff9fc4', logo_path: null, card_logo_path: null, link: 'https://linktr.ee/LWiCS' },
      },
    ],
    event_documents: [
      { title: 'Speaker slides', kind: 'slides', path: 'mtp/slides.pdf', url: null, sort_order: 1 },
      { title: 'Sign up', kind: 'form', path: null, url: 'https://forms.gle/abc', sort_order: 0 },
    ],
    event_hosts: [
      { sort_order: 1, guests: { name: 'Sam Lee', title: 'SWE', picture_path: 'sam.png', link_url: null, companies: RBC } },
      {
        sort_order: 0,
        guests: { name: 'Ana Ruiz', title: 'PM', picture_path: null, link_url: 'https://linkedin.com/in/ana', companies: STRIPE },
      },
      { sort_order: 2, guests: null },
    ],
    event_related: [
      {
        sort_order: 0,
        related: {
          slug: 'meet-the-pros-2025',
          title: 'Meet the Pros',
          date: '2025-11-20',
          photos: [
            photoRow('mtp25/c.jpg', 2),
            photoRow('mtp25/a.jpg', 0, { alt: 'The panel' }),
            photoRow('mtp25/d.jpg', 3),
            photoRow('mtp25/b.jpg', 1),
            // Uploaded but not chosen for the page, so the site never shows it.
            photoRow('mtp25/hidden.jpg', 4, { on_event_page: false }),
          ],
        },
      },
      { sort_order: 1, related: { slug: 'meet-the-pros-2024', title: 'Meet the Pros', date: '2024-11-21', photos: [] } },
      { sort_order: 2, related: { slug: 'meet-the-pros-2027', title: 'Meet the Pros', date: '2027-11-18', photos: [] } },
    ],
    ...overrides,
  };
}
