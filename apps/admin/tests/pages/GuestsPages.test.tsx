import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listCompanies } from '../../src/lib/data/companies';
import { setGuestEvents } from '../../src/lib/data/event-hosts';
import { listEvents } from '../../src/lib/data/events';
import {
  createGuest,
  deleteGuest,
  getGuest,
  getGuestUses,
  listGuestBook,
  listGuests,
  updateGuest,
} from '../../src/lib/data/guests';
import { downloadFile } from '../../src/lib/other/download';
import { UnavailableError } from '../../src/lib/server/errors';
import type { Company } from '../../src/types/company';
import type { Guest, GuestBookLine } from '../../src/types/guest';
import { sampleEvent } from '../fixtures/events';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/guests');
vi.mock('../../src/lib/data/companies');
vi.mock('../../src/lib/data/events');
vi.mock('../../src/lib/data/event-hosts');
vi.mock('../../src/lib/other/download');

const MTP = sampleEvent({ id: '0b6f4c1e-3a2d-4e5f-8a9b-1c2d3e4f5a6b', title: 'Meet the Professionals', date: '2026-11-19' });
const HACK_NIGHT = sampleEvent({ id: '7e8f9a0b-1c2d-4e3f-9a4b-5c6d7e8f9a0b', title: 'Hack Night', date: '2026-10-30' });

const NO_LOGO = { logoPath: null, logoUrl: null, cardLogoPath: null, cardLogoUrl: null, link: null };
const ACCENTURE: Company = { id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', name: 'Accenture', colour: '#a100ff', ...NO_LOGO };
const GOOGLE: Company = { id: '8b7c6d5e-4f3a-4b2c-9d1e-0f9a8b7c6d5e', name: 'Google', colour: '#4285f4', ...NO_LOGO };

const STEPHANIE: Guest = {
  id: '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a',
  name: 'Stephanie Yee',
  title: 'Infra Transformation Senior Manager',
  companyId: ACCENTURE.id,
  picturePath: null,
  pictureUrl: null,
  linkUrl: 'https://www.linkedin.com/in/stephanie-yee',
};
const ALEX: Guest = {
  ...STEPHANIE,
  id: '6e5d4c3b-2a1f-4e0d-9c8b-7a6f5e4d3c2b',
  name: 'Alex Astrum',
  title: 'Sr. Developer Relations Engineer',
  companyId: GOOGLE.id,
};

const BOOK: readonly GuestBookLine[] = [
  { guest: ALEX, company: GOOGLE, events: 1, photos: 1, lastSpoke: '2025-03-12' },
  { guest: STEPHANIE, company: ACCENTURE, events: 1, photos: 2, lastSpoke: '2026-11-19' },
];

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(listGuestBook).mockResolvedValue(BOOK);
  vi.mocked(listGuests).mockResolvedValue([STEPHANIE, ALEX]);
  vi.mocked(listCompanies).mockResolvedValue([ACCENTURE, GOOGLE]);
  vi.mocked(listEvents).mockResolvedValue([MTP, HACK_NIGHT]);
});

/** The guests' names in the guest book, in order. */
function namesInBook() {
  return within(screen.getByRole('region', { name: 'Guest book' }))
    .getAllByRole('listitem')
    .map((line) => within(line).getByText(/^(Stephanie Yee|Alex Astrum)$/).textContent);
}

describe('GuestsPage', () => {
  it('lists every guest with their company and what they are in', async () => {
    renderApp('/guests');

    const book = await screen.findByRole('region', { name: 'Guest book' });
    expect(namesInBook()).toEqual(['Stephanie Yee', 'Alex Astrum']);
    expect(within(book).getAllByText('Accenture').length).toBeGreaterThan(0);
    expect(within(book).getAllByText('1 event · 2 photos').length).toBeGreaterThan(0);
  });

  it('puts guests not on an event yet first, under their own heading', async () => {
    const MAHSA: Guest = { ...STEPHANIE, id: '1f2e3d4c-5b6a-4798-8a7b-6c5d4e3f2a1b', name: 'Mahsa Panahi' };
    const unplaced = { guest: MAHSA, company: null, events: 0, photos: 0, lastSpoke: null };
    vi.mocked(listGuestBook).mockResolvedValue([...BOOK, unplaced]);
    renderApp('/guests');

    const waiting = await screen.findByRole('region', { name: /Not on an event yet/ });
    expect(within(waiting).getByText('Mahsa Panahi')).toBeInTheDocument();
    expect(within(waiting).getAllByText(/No event yet/).length).toBeGreaterThan(0);
    expect(within(screen.getByRole('region', { name: 'By latest talk' })).queryByText('Mahsa Panahi')).toBeNull();
  });

  it('leaves out the waiting heading when everyone is on an event', async () => {
    renderApp('/guests');

    await screen.findByRole('region', { name: 'Guest book' });
    expect(screen.queryByRole('region', { name: /Not on an event yet/ })).not.toBeInTheDocument();
  });

  it('finds a guest by their company', async () => {
    renderApp('/guests');

    await userEvent.type(await screen.findByLabelText('Find a guest'), 'goog');

    expect(namesInBook()).toEqual(['Alex Astrum']);
  });

  it('says so when nobody matches the search', async () => {
    renderApp('/guests');

    await userEvent.type(await screen.findByLabelText('Find a guest'), 'shopify');

    expect(screen.getByText('Nobody matches "shopify".')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear the search' }));
    expect(namesInBook()).toEqual(['Stephanie Yee', 'Alex Astrum']);
  });

  it('exports every guest as a CSV file, with their company by name', async () => {
    renderApp('/guests');

    await userEvent.click(await screen.findByRole('button', { name: 'Export CSV' }));

    expect(downloadFile).toHaveBeenCalledWith({
      name: expect.stringMatching(/^lcs-guests-\d{4}-\d{2}-\d{2}\.csv$/),
      text: expect.stringContaining(
        `${STEPHANIE.id},Stephanie Yee,Infra Transformation Senior Manager,Accenture,https://www.linkedin.com/in/stephanie-yee`,
      ),
    });
  });

  it('shows an empty guest book as empty, with a way to add the first guest', async () => {
    vi.mocked(listGuestBook).mockResolvedValue([]);
    renderApp('/guests');

    expect(await screen.findByText('The guest book is empty.')).toBeInTheDocument();
  });

  it('shows a failed load as failed, not as an empty book, and tries again', async () => {
    vi.mocked(listGuestBook).mockRejectedValueOnce(new UnavailableError('The guest book could not be loaded.'));
    renderApp('/guests');

    expect(await screen.findByText('The guest book could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByText('The guest book is empty.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'Guest book' })).toBeInTheDocument();
  });

  it('asks before deleting a guest, naming what they come off', async () => {
    vi.mocked(deleteGuest).mockResolvedValue();
    renderApp('/guests');

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Stephanie Yee' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Stephanie Yee?' });
    expect(dialog).toHaveAccessibleDescription(/They come off 1 event and 2 photos\./);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(deleteGuest).toHaveBeenCalledWith(STEPHANIE);
  });
});

describe('NewGuestPage', () => {
  it("won't save without a name, and says why", async () => {
    renderApp('/guests/new');

    await userEvent.type(await screen.findByLabelText('Role'), 'Analyst');
    await userEvent.click(screen.getByRole('button', { name: 'Add guest' }));

    expect(await screen.findByLabelText('Name')).toHaveAccessibleDescription('Give the guest a name.');
    expect(createGuest).not.toHaveBeenCalled();
  });

  it('saves a new guest at their company, and says so in the guest book', async () => {
    vi.mocked(createGuest).mockResolvedValue('7c6d5e4f-3a2b-4c1d-8e0f-9a8b7c6d5e4f');
    renderApp('/guests/new');

    await userEvent.type(await screen.findByLabelText('Name'), 'Mahsa Panahi');
    await userEvent.type(screen.getByLabelText('Role'), 'Machine Learning Engineer');
    await screen.findByRole('option', { name: 'Google' });
    await userEvent.selectOptions(screen.getByLabelText('Company'), 'Google');
    await userEvent.click(screen.getByRole('button', { name: 'Add guest' }));

    expect(createGuest).toHaveBeenCalledWith(
      { name: 'Mahsa Panahi', title: 'Machine Learning Engineer', companyId: GOOGLE.id, linkUrl: null },
      { kind: 'keep' },
      [],
    );
    expect(await screen.findByText('Saved "Mahsa Panahi".')).toBeInTheDocument();
  });

  it('saves the events a new guest speaks at', async () => {
    vi.mocked(createGuest).mockResolvedValue('5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a');
    renderApp('/guests/new');

    await userEvent.type(await screen.findByLabelText('Name'), 'Mahsa Panahi');
    await screen.findByRole('option', { name: 'Meet the Professionals (Thu, Nov 19)' });
    await userEvent.selectOptions(screen.getByLabelText('Add an event'), 'Meet the Professionals (Thu, Nov 19)');
    await userEvent.click(screen.getByRole('button', { name: 'Add guest' }));

    expect(createGuest).toHaveBeenCalledWith(expect.objectContaining({ name: 'Mahsa Panahi' }), { kind: 'keep' }, [MTP.id]);
  });

  it('links to Companies for a company that is not in the list yet', async () => {
    renderApp('/guests/new');

    expect(await screen.findByRole('link', { name: 'Manage companies' })).toHaveAttribute('href', '/guests/companies');
  });
});

describe('EditGuestPage', () => {
  beforeEach(() => {
    vi.mocked(getGuest).mockResolvedValue(STEPHANIE);
    vi.mocked(getGuestUses).mockResolvedValue({
      events: [{ id: MTP.id, title: MTP.title, date: MTP.date }],
      photos: 2,
    });
  });

  it('saves only what was changed', async () => {
    vi.mocked(updateGuest).mockResolvedValue();
    vi.mocked(setGuestEvents).mockResolvedValue();
    renderApp(`/guests/${STEPHANIE.id}`);

    const role = await screen.findByLabelText('Role');
    await userEvent.clear(role);
    await userEvent.type(role, 'Senior Manager');
    await userEvent.click(screen.getByRole('button', { name: 'Save guest' }));

    expect(updateGuest).toHaveBeenCalledWith(STEPHANIE, { title: 'Senior Manager' }, { kind: 'keep' });
    expect(setGuestEvents).toHaveBeenCalledWith(STEPHANIE.id, [MTP.id]);
    expect(await screen.findByText('Saved "Stephanie Yee".')).toBeInTheDocument();
  });

  it('moves them to another event', async () => {
    vi.mocked(updateGuest).mockResolvedValue();
    vi.mocked(setGuestEvents).mockResolvedValue();
    renderApp(`/guests/${STEPHANIE.id}`);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Take them off Meet the Professionals (Thu, Nov 19)' }),
    );
    await screen.findByRole('option', { name: 'Hack Night (Fri, Oct 30)' });
    await userEvent.selectOptions(screen.getByLabelText('Add an event'), 'Hack Night (Fri, Oct 30)');
    await userEvent.click(screen.getByRole('button', { name: 'Save guest' }));

    expect(setGuestEvents).toHaveBeenCalledWith(STEPHANIE.id, [HACK_NIGHT.id]);
    expect(await screen.findByText('Saved "Stephanie Yee".')).toBeInTheDocument();
  });

  it('says how many photos they are in, linking to them on Photos', async () => {
    renderApp(`/guests/${STEPHANIE.id}`);

    const photos = await screen.findByRole('region', { name: 'Their photos' });
    expect(within(photos).getByRole('link', { name: 'Tagged in 2 photos' })).toHaveAttribute(
      'href',
      `/photos?view=speakers#group-${STEPHANIE.id}`,
    );
  });

  it('deletes the guest after asking, then goes back to the guest book', async () => {
    vi.mocked(deleteGuest).mockResolvedValue();
    renderApp(`/guests/${STEPHANIE.id}`);

    await screen.findByRole('link', { name: 'Tagged in 2 photos' });
    await userEvent.click(screen.getByRole('button', { name: 'Delete guest' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Stephanie Yee?' });
    expect(dialog).toHaveAccessibleDescription(/They come off 1 event and 2 photos\./);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(deleteGuest).toHaveBeenCalledWith(STEPHANIE);
    expect(await screen.findByRole('region', { name: 'Guest book' })).toBeInTheDocument();
  });

  it('says so when there is no such guest', async () => {
    vi.mocked(getGuest).mockResolvedValue(null);
    renderApp(`/guests/${STEPHANIE.id}`);

    expect(await screen.findByText("There's no guest at this address.")).toBeInTheDocument();
  });
});
