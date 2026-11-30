import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listSpeakerLinks } from '../../src/lib/data/event-hosts';
import { listEvents } from '../../src/lib/data/events';
import { listGuests } from '../../src/lib/data/guests';
import { deletePhotos, getPhoto, listPhotos, savePhoto, tagGuest, updatePhotos } from '../../src/lib/data/photos';
import { UnavailableError } from '../../src/lib/server/errors';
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

const OTHER_EVENT_ID = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const MTP = sampleEvent({ id: '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b', title: 'Meet the Professionals', date: '2026-11-19' });

function guest(id: string, name: string): Guest {
  return { id, name, title: null, companyId: null, picturePath: null, pictureUrl: null, linkUrl: null };
}
const STEPHANIE = guest('5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a', 'Stephanie Yee');
const KANWAR = guest('6e5d4c3b-2a1f-4e0d-9c8b-7a6f5e4d3c2b', 'Kanwar Anand');
// Spoke at another event, so never offered on Meet the Professionals photos.
const MUBIN = guest('7f6e5d4c-3b2a-4f1e-8d9c-0b1a2c3d4e5f', 'Mubin Qureshi');

function photo(id: string, overrides: Partial<Photo> = {}): Photo {
  return {
    id,
    path: `${id}.jpg`,
    url: `https://lcs.supabase.co/storage/v1/object/public/event-photos/${id}.jpg`,
    description: null,
    eventId: MTP.id,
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

const PANEL = photo('11111111-1111-4111-8111-111111111111', { description: 'The panel', guestOrder: { [STEPHANIE.id]: 1 } });
const LINE = photo('22222222-2222-4222-8222-222222222222', { description: 'The Q&A line' });

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(listEvents).mockResolvedValue([MTP]);
  vi.mocked(listGuests).mockResolvedValue([STEPHANIE, KANWAR, MUBIN]);
  vi.mocked(listSpeakerLinks).mockResolvedValue([
    { eventId: MTP.id, guestId: STEPHANIE.id },
    { eventId: MTP.id, guestId: KANWAR.id },
    { eventId: OTHER_EVENT_ID, guestId: MUBIN.id },
  ]);
  vi.mocked(listPhotos).mockResolvedValue([PANEL, LINE]);
});

/** Opens Photos and selects the panel and the line. */
async function selectBoth() {
  renderApp('/photos');
  await userEvent.click(await screen.findByRole('button', { name: 'Select The panel' }));
  await userEvent.click(screen.getByRole('button', { name: 'Select The Q&A line' }));
  return within(screen.getByRole('region', { name: 'Selected photos' }));
}

describe('Selecting photos on Photos', () => {
  it('shows the bulk bar once a photo is selected, and hides it when cleared', async () => {
    const bar = await selectBoth();

    expect(bar.getByText('2 photos selected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select The panel' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(bar.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('region', { name: 'Selected photos' })).not.toBeInTheDocument();
  });

  it('selects a whole event at once', async () => {
    renderApp('/photos');

    await userEvent.click(await screen.findByRole('button', { name: 'Select all of Meet the Professionals' }));

    expect(screen.getByText('2 photos selected')).toBeInTheDocument();
  });

  it('switches the wall between small, medium and large photos', async () => {
    renderApp('/photos');

    expect(await screen.findByRole('radio', { name: 'Medium' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Large' }));
    expect(screen.getByRole('radio', { name: 'Large' })).toBeChecked();
  });

  it("puts every selected photo on its event's page at once", async () => {
    vi.mocked(updatePhotos).mockResolvedValue();
    const bar = await selectBoth();

    await userEvent.click(bar.getByRole('button', { name: 'On page' }));
    const sheet = await screen.findByRole('dialog', { name: "Event's page" });
    await userEvent.click(within(sheet).getByRole('button', { name: "Show on the event's page" }));

    expect(updatePhotos).toHaveBeenCalledWith([PANEL.id, LINE.id], { onEventPage: true });
    expect(await bar.findByText("Put 2 photos on their event's page.")).toBeInTheDocument();
  });

  it('puts every selected photo in the team credits at once', async () => {
    vi.mocked(updatePhotos).mockResolvedValue();
    const bar = await selectBoth();

    await userEvent.click(bar.getByRole('button', { name: 'Credits' }));
    const sheet = await screen.findByRole('dialog', { name: 'Team credits' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add to team credits' }));

    expect(updatePhotos).toHaveBeenCalledWith([PANEL.id, LINE.id], { isTeamPhoto: true });
    expect(await bar.findByText('Put 2 photos in the team credits.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sets the event on every selected photo', async () => {
    vi.mocked(updatePhotos).mockResolvedValue();
    const bar = await selectBoth();

    await userEvent.click(bar.getByRole('button', { name: 'Event' }));
    const sheet = await screen.findByRole('dialog', { name: 'Set the event' });
    await userEvent.selectOptions(within(sheet).getByLabelText('Event for the selected photos'), 'No event');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Set event' }));

    expect(updatePhotos).toHaveBeenCalledWith([PANEL.id, LINE.id], { eventId: null });
  });

  it('tags a guest in every selected photo', async () => {
    vi.mocked(tagGuest).mockResolvedValue();
    const bar = await selectBoth();

    await userEvent.click(bar.getByRole('button', { name: 'Guest' }));
    const sheet = await screen.findByRole('dialog', { name: 'Tag a guest' });
    await within(sheet).findByRole('option', { name: 'Kanwar Anand' });
    await userEvent.selectOptions(within(sheet).getByLabelText('Guest to tag'), 'Kanwar Anand');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Tag guest' }));

    expect(tagGuest).toHaveBeenCalledWith([PANEL.id, LINE.id], KANWAR.id);
    expect(within(sheet).queryByRole('option', { name: 'Mubin Qureshi' })).not.toBeInTheDocument();
  });

  it('says why a change failed, and keeps the sheet open to try again', async () => {
    vi.mocked(updatePhotos).mockRejectedValue(new UnavailableError("The photos couldn't be changed."));
    const bar = await selectBoth();

    await userEvent.click(bar.getByRole('button', { name: 'Describe' }));
    const sheet = await screen.findByRole('dialog', { name: 'Describe them' });
    await userEvent.type(within(sheet).getByLabelText('Description for the selected photos'), 'Panel night');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save description' }));

    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      "The photos couldn't be changed. Nothing was changed.",
    );
    expect(within(sheet).getByRole('button', { name: 'Save description' })).toBeEnabled();
  });

  it('closes a sheet on Cancel without changing anything', async () => {
    const bar = await selectBoth();

    await userEvent.click(bar.getByRole('button', { name: 'Event' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(updatePhotos).not.toHaveBeenCalled();
  });

  it('offers Edit only while one photo is selected', async () => {
    const bar = await selectBoth();
    expect(bar.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Select The Q&A line' }));

    expect(bar.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `/photos/${PANEL.id}`);
  });

  it('asks before deleting the selected photos, naming how many', async () => {
    vi.mocked(deletePhotos).mockResolvedValue();
    const bar = await selectBoth();

    await userEvent.click(bar.getByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete 2 photos?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(deletePhotos).toHaveBeenCalledWith([PANEL, LINE]);
  });
});

describe('EditPhotoPage', () => {
  it("offers only the event's speakers, and asks for an event first when there isn't one", async () => {
    vi.mocked(getPhoto).mockResolvedValue(PANEL);
    renderApp(`/photos/${PANEL.id}`);

    expect(await screen.findByRole('option', { name: 'Kanwar Anand' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Mubin Qureshi' })).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Event'), 'No event yet');
    expect(screen.getByText('Set the event first to tag its speakers.')).toBeInTheDocument();
    // Stephanie was tagged already, so she stays until she's taken off.
    expect(screen.getByRole('button', { name: 'Take Stephanie Yee off this photo' })).toBeInTheDocument();
  });

  it('saves the description, event, guests, team setting and focus point together', async () => {
    vi.mocked(getPhoto).mockResolvedValue(PANEL);
    vi.mocked(savePhoto).mockResolvedValue();
    renderApp(`/photos/${PANEL.id}`);

    const description = await screen.findByLabelText('Description');
    await userEvent.clear(description);
    await userEvent.type(description, '  The panel, from the back ');
    await userEvent.click(screen.getByRole('button', { name: 'Take Stephanie Yee off this photo' }));
    await screen.findByRole('option', { name: 'Kanwar Anand' });
    await userEvent.selectOptions(screen.getByLabelText('Add a guest'), 'Kanwar Anand');
    await userEvent.click(screen.getByRole('switch', { name: 'Show this photo beside the team credits' }));
    fireEvent.keyDown(screen.getByRole('button', { name: /^Focus point: 50% across, 50% down/ }), { key: 'ArrowRight' });
    await userEvent.click(screen.getByRole('button', { name: 'Save photo' }));

    expect(savePhoto).toHaveBeenCalledWith(PANEL, {
      description: 'The panel, from the back',
      eventId: MTP.id,
      isTeamPhoto: true,
      onEventPage: false,
      focus: { x: 0.55, y: 0.5 },
      guestIds: [KANWAR.id],
    });
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
  });

  it("puts a photo on its event's page", async () => {
    vi.mocked(getPhoto).mockResolvedValue(PANEL);
    vi.mocked(savePhoto).mockResolvedValue();
    renderApp(`/photos/${PANEL.id}`);

    await userEvent.click(await screen.findByRole('switch', { name: "Show this photo on its event's page" }));
    await userEvent.click(screen.getByRole('button', { name: 'Save photo' }));

    expect(savePhoto).toHaveBeenCalledWith(PANEL, expect.objectContaining({ onEventPage: true }));
  });

  it('shows why a save failed', async () => {
    vi.mocked(getPhoto).mockResolvedValue(PANEL);
    vi.mocked(savePhoto).mockRejectedValue(new UnavailableError("The photo couldn't be saved."));
    renderApp(`/photos/${PANEL.id}`);

    await userEvent.click(await screen.findByRole('button', { name: 'Save photo' }));

    expect(await screen.findByRole('alert')).toHaveTextContent("The photo couldn't be saved.");
  });

  it('says so when there is no photo at the address', async () => {
    vi.mocked(getPhoto).mockResolvedValue(null);
    renderApp('/photos/33333333-3333-4333-8333-333333333333');

    expect(await screen.findByText("There's no photo at this address.")).toBeInTheDocument();
  });

  it('deletes the photo after asking, then goes back to Photos', async () => {
    vi.mocked(getPhoto).mockResolvedValue(PANEL);
    vi.mocked(deletePhotos).mockResolvedValue();
    renderApp(`/photos/${PANEL.id}`);

    await userEvent.click(await screen.findByRole('button', { name: 'Delete photo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete The panel?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(deletePhotos).toHaveBeenCalledWith([PANEL]);
    expect(await screen.findByRole('link', { name: 'Photos' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('Coming back to Photos', () => {
  afterEach(() => {
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('lands where the wall was scrolled to, after opening a photo and going back', async () => {
    vi.mocked(getPhoto).mockResolvedValue(PANEL);
    const scrollTo = vi.spyOn(window, 'scrollTo');
    renderApp('/photos');

    await screen.findByRole('button', { name: 'Select The panel' });
    Object.defineProperty(window, 'scrollY', { value: 1200, configurable: true });
    await userEvent.click(screen.getByRole('link', { name: 'Edit The panel' }));
    await screen.findByLabelText('Description');
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    await userEvent.click(screen.getByRole('link', { name: 'Back to Photos' }));

    await screen.findByRole('button', { name: 'Select The panel' });
    expect(scrollTo).toHaveBeenLastCalledWith(0, 1200);
  });
});
