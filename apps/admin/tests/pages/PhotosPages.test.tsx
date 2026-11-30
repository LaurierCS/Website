import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listSpeakerLinks } from '../../src/lib/data/event-hosts';
import { listEvents } from '../../src/lib/data/events';
import { listGuests } from '../../src/lib/data/guests';
import { listPhotos, uploadPhoto } from '../../src/lib/data/photos';
import { UnavailableError } from '../../src/lib/server/errors';
import { preparePhoto, type PreparedPhoto } from '../../src/lib/ui/prepare-photo';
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
vi.mock('../../src/lib/ui/prepare-photo');

const MTP = sampleEvent({ id: '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b', title: 'Meet the Professionals', date: '2026-11-19' });
const HACK_NIGHT = sampleEvent({ id: '7e8f9a0b-1c2d-4e3f-9a4b-5c6d7e8f9a0b', title: 'Hack Night', date: '2026-10-30' });

const STEPHANIE: Guest = {
  id: '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a',
  name: 'Stephanie Yee',
  title: 'Infra Transformation Senior Manager',
  companyId: null,
  picturePath: null,
  pictureUrl: null,
  linkUrl: null,
};

function photo(id: string, eventId: string | null, overrides: Partial<Photo> = {}): Photo {
  return {
    id,
    path: `${id}.jpg`,
    url: `https://lcs.supabase.co/storage/v1/object/public/event-photos/${id}.jpg`,
    description: null,
    eventId,
    isTeamPhoto: false,
    onEventPage: false,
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

const PANEL = photo('11111111-1111-4111-8111-111111111111', MTP.id, { description: 'The panel, from the back', isTeamPhoto: true });
const PITCHES = photo('22222222-2222-4222-8222-222222222222', HACK_NIGHT.id);
const UNSORTED = photo('33333333-3333-4333-8333-333333333333', null);

const PREPARED: PreparedPhoto = {
  image: { file: new File(['x'], 'photo.jpg', { type: 'image/jpeg' }), extension: 'jpg' },
  width: 2400,
  height: 1600,
};

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(listEvents).mockResolvedValue([MTP, HACK_NIGHT]);
  vi.mocked(listGuests).mockResolvedValue([STEPHANIE]);
  // Stephanie speaks at Meet the Professionals; Hack Night has no speakers.
  vi.mocked(listSpeakerLinks).mockResolvedValue([{ eventId: MTP.id, guestId: STEPHANIE.id }]);
});

describe('PhotosPage', () => {
  it('shows the photos grouped by event, newest event first, then the ones with no event', async () => {
    vi.mocked(listPhotos).mockResolvedValue([UNSORTED, PITCHES, PANEL]);
    renderApp('/photos');

    await screen.findByRole('region', { name: 'Meet the Professionals' });
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Meet the Professionals',
      'Hack Night',
      'No event yet',
    ]);
    const mtp = within(screen.getByRole('region', { name: 'Meet the Professionals' }));
    expect(mtp.getByRole('button', { name: 'Select The panel, from the back' })).toBeInTheDocument();
    expect(mtp.getByText('Team')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Hack Night' })).getByText('No description yet')).toBeInTheDocument();
  });

  it('says there are no photos yet, and links to uploading', async () => {
    vi.mocked(listPhotos).mockResolvedValue([]);
    renderApp('/photos');

    expect(await screen.findByText('No photos yet.')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Upload photos' }).length).toBeGreaterThan(0);
  });

  it('shows an error with a retry when the photos fail to load, never "no photos"', async () => {
    vi.mocked(listPhotos).mockRejectedValueOnce(new UnavailableError('Photos could not be loaded.'));
    vi.mocked(listPhotos).mockResolvedValueOnce([PANEL]);
    renderApp('/photos');

    expect(await screen.findByRole('alert')).toHaveTextContent('Photos could not be loaded.');
    expect(screen.queryByText('No photos yet.')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'Meet the Professionals' })).toBeInTheDocument();
  });

  it('has a Photos section in the nav', async () => {
    vi.mocked(listPhotos).mockResolvedValue([]);
    renderApp('/photos');

    expect(await screen.findByRole('link', { name: 'Photos' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('UploadPhotosPage', () => {
  const files = [
    new File(['a'], 'IMG_1.jpg', { type: 'image/jpeg' }),
    new File(['b'], 'IMG_2.jpg', { type: 'image/jpeg' }),
  ];

  it('uploads every chosen photo with the event, guest and team setting picked for the batch', async () => {
    vi.mocked(preparePhoto).mockResolvedValue({ kind: 'ready', photo: PREPARED });
    vi.mocked(uploadPhoto).mockResolvedValue();
    renderApp('/photos/upload');

    // The events arrive once they've loaded, and the guests once an event with speakers is picked.
    await screen.findByRole('option', { name: 'Meet the Professionals (Thu, Nov 19)' });
    await userEvent.selectOptions(screen.getByLabelText('Event'), 'Meet the Professionals (Thu, Nov 19)');
    await screen.findByRole('option', { name: 'Stephanie Yee' });
    await userEvent.selectOptions(screen.getByLabelText('Guest in every photo'), 'Stephanie Yee');
    await userEvent.click(screen.getByRole('switch', { name: 'Show these photos beside the team credits' }));
    await userEvent.upload(screen.getByLabelText(/Choose photos/), files);

    expect(await screen.findByText('2 of 2 saved')).toBeInTheDocument();
    expect(uploadPhoto).toHaveBeenCalledTimes(2);
    expect(uploadPhoto).toHaveBeenCalledWith(PREPARED, { eventId: MTP.id, guestId: STEPHANIE.id, isTeamPhoto: true, onEventPage: false });
    expect(screen.getByRole('link', { name: 'See them in Photos' })).toBeInTheDocument();
  });

  it("offers only the chosen event's speakers, and says where to add them when it has none", async () => {
    renderApp('/photos/upload');

    expect(await screen.findByText('Set the event first to tag its speakers.')).toBeInTheDocument();
    await screen.findByRole('option', { name: 'Hack Night (Fri, Oct 30)' });
    await userEvent.selectOptions(screen.getByLabelText('Event'), 'Hack Night (Fri, Oct 30)');

    // The note links to Guests, where speakers are put on their events.
    const note = screen.getByText(/No speakers on this event yet/);
    expect(within(note).getByRole('link', { name: 'Guests' })).toHaveAttribute('href', '/guests');
    expect(screen.queryByRole('option', { name: 'Stephanie Yee' })).not.toBeInTheDocument();
  });

  it('says why a photo failed and tries only the failed ones again', async () => {
    vi.mocked(preparePhoto).mockResolvedValue({ kind: 'ready', photo: PREPARED });
    vi.mocked(uploadPhoto)
      .mockResolvedValueOnce()
      .mockRejectedValueOnce(new UnavailableError("The photo couldn't be saved."))
      .mockResolvedValueOnce();
    renderApp('/photos/upload');

    await userEvent.upload(await screen.findByLabelText(/Choose photos/), files);

    expect(await screen.findByText('1 of 2 saved · 1 failed')).toBeInTheDocument();
    expect(screen.getByText("The photo couldn't be saved.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try the failed ones again' }));
    expect(await screen.findByText('2 of 2 saved')).toBeInTheDocument();
    expect(uploadPhoto).toHaveBeenCalledTimes(3);
  });

  it("shows why a file can't be used without uploading it", async () => {
    vi.mocked(preparePhoto).mockResolvedValue({ kind: 'rejected', reason: "logo.svg isn't a photo we can use." });
    renderApp('/photos/upload');

    await userEvent.upload(await screen.findByLabelText(/Choose photos/), [new File(['x'], 'logo.svg', { type: 'image/jpeg' })]);

    expect(await screen.findByText("logo.svg isn't a photo we can use.")).toBeInTheDocument();
    expect(uploadPhoto).not.toHaveBeenCalled();
  });

  it('says so and leaves the event empty when the events list fails', async () => {
    vi.mocked(listEvents).mockRejectedValue(new UnavailableError('Events could not be loaded.'));
    renderApp('/photos/upload');

    expect(await screen.findByText("Events couldn't be loaded. Set them on each photo later.")).toBeInTheDocument();
    expect(screen.getByLabelText('Event')).toBeDisabled();
  });
});
