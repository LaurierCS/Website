import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listSpeakerLinks } from '../../src/lib/data/event-hosts';
import { listEvents } from '../../src/lib/data/events';
import { listGuests } from '../../src/lib/data/guests';
import { listPhotos } from '../../src/lib/data/photos';
import type { Guest } from '../../src/types/guest';
import type { Photo } from '../../src/types/photo';
import { sampleEvent } from '../fixtures/events';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/events');
vi.mock('../../src/lib/data/event-hosts');
vi.mock('../../src/lib/data/guests');
vi.mock('../../src/lib/data/photos');

const MTP = sampleEvent({ id: '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b', title: 'Meet the Professionals', date: '2026-11-19' });
const STEPHANIE: Guest = {
  id: '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a',
  name: 'Stephanie Yee',
  title: null,
  companyId: null,
  picturePath: null,
  pictureUrl: null,
  linkUrl: null,
};

function photo(id: string, description: string, overrides: Partial<Photo> = {}): Photo {
  return {
    id,
    path: `${id}.jpg`,
    url: `https://lcs.supabase.co/storage/v1/object/public/event-photos/${id}.jpg`,
    description,
    eventId: MTP.id,
    isTeamPhoto: false,
    width: 1600,
    height: 1200,
    focus: { x: 0.5, y: 0.5 },
    guestOrder: {},
    galleryOrder: 0,
    teamOrder: 0,
    createdAt: '2026-11-19T23:10:00+00:00',
    ...overrides,
  };
}

const BOOTH = photo('11111111-1111-4111-8111-111111111111', 'The booth', { isTeamPhoto: true, teamOrder: 2, galleryOrder: 1 });
const RETREAT = photo('22222222-2222-4222-8222-222222222222', 'The retreat', {
  isTeamPhoto: true,
  teamOrder: 1,
  galleryOrder: 2,
  guestOrder: { [STEPHANIE.id]: 2 },
});
const PANEL = photo('33333333-3333-4333-8333-333333333333', 'The panel', { galleryOrder: 3, guestOrder: { [STEPHANIE.id]: 1 } });

/** The photos a group shows, by name, in order. */
function photosIn(group: string) {
  return within(screen.getByRole('region', { name: group }))
    .getAllByRole('img')
    .map((image) => image.getAttribute('alt'));
}

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(listEvents).mockResolvedValue([MTP]);
  vi.mocked(listGuests).mockResolvedValue([STEPHANIE]);
  vi.mocked(listSpeakerLinks).mockResolvedValue([{ eventId: MTP.id, guestId: STEPHANIE.id }]);
  vi.mocked(listPhotos).mockResolvedValue([PANEL, RETREAT, BOOTH]);
});

describe('Photo views', () => {
  it("shows each event's photos in its gallery order", async () => {
    renderApp('/photos');
    await screen.findByRole('region', { name: 'Meet the Professionals' });

    expect(photosIn('Meet the Professionals')).toEqual(['The booth', 'The retreat', 'The panel']);
  });

  it('shows the team photos in the order the credits show them', async () => {
    renderApp('/photos');
    await userEvent.click(await screen.findByRole('link', { name: 'Team credits' }));

    await screen.findByRole('region', { name: 'Beside the credits' });
    expect(photosIn('Beside the credits')).toEqual(['The retreat', 'The booth']);
    expect(screen.getByRole('link', { name: 'Team credits' })).toHaveAttribute('aria-current', 'page');
  });

  it("shows each speaker's photos in their order", async () => {
    renderApp('/photos?view=speakers');

    await screen.findByRole('region', { name: 'Stephanie Yee' });
    expect(photosIn('Stephanie Yee')).toEqual(['The panel', 'The retreat']);
  });

  it("scrolls to a speaker's photos when a link goes straight to them", async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    renderApp(`/photos?view=speakers#group-${STEPHANIE.id}`);

    const group = await screen.findByRole('region', { name: 'Stephanie Yee' });
    expect(scroll.mock.contexts).toContain(group);
  });

  it('says so when no photo is in the team credits yet', async () => {
    vi.mocked(listPhotos).mockResolvedValue([PANEL]);
    renderApp('/photos?view=team');

    expect(await screen.findByText('No team photos yet.')).toBeInTheDocument();
  });
});
