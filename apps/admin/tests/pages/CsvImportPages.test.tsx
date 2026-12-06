import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EVENTS_EXPORT } from '../../src/lib/csv/events-csv';
import { listBuildings } from '../../src/lib/data/buildings';
import { importCompanies, listCompanies } from '../../src/lib/data/companies';
import { importEvents, listEvents } from '../../src/lib/data/events';
import { importGuests, listGuestBook, listGuests } from '../../src/lib/data/guests';
import { importTeam, listTeam } from '../../src/lib/data/team';
import { UnavailableError } from '../../src/lib/server/errors';
import type { Company } from '../../src/types/company';
import type { Guest } from '../../src/types/guest';
import type { TeamMember } from '../../src/types/team';
import { sampleEvent } from '../fixtures/events';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/buildings');
vi.mock('../../src/lib/data/companies');
vi.mock('../../src/lib/data/events');
vi.mock('../../src/lib/data/guests');
vi.mock('../../src/lib/data/team');
// The Events page's check-in banner: nothing is coming up in these tests.
vi.mock('../../src/lib/data/checkin', () => ({ getCheckinEvent: vi.fn(async () => null) }));

const HACK_NIGHT = sampleEvent({
  id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f',
  title: 'Hack Night',
  date: '2026-11-20',
  startTime: '19:30:00',
  buildingCode: 'BA',
  room: '201',
});

const SAM: TeamMember = {
  id: '6f1c2b8e-2d1a-4c5e-9b7f-0a1b2c3d4e5f',
  name: 'Sam Rivera',
  role: 'VP Engineering',
  department: 'Engineering',
  isPublic: true,
  photoPath: null,
  pictureUrl: null,
  githubUrl: null,
  linkedinUrl: null,
};

const GOOGLE: Company = {
  id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  name: 'Google',
  colour: '#4285f4',
  logoPath: null,
  logoUrl: null,
  cardLogoPath: null,
  cardLogoUrl: null,
  link: null,
};

const ALEX: Guest = {
  id: '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b',
  name: 'Alex Astrum',
  title: 'Developer Relations Engineer',
  companyId: GOOGLE.id,
  picturePath: null,
  pictureUrl: null,
  linkUrl: null,
};

type EventColumn = (typeof EVENTS_EXPORT.columns)[number];

const EVENTS_HEADER = EVENTS_EXPORT.columns.join(',');

/** One line of an events file with the cells given, in the export's column order; the rest are empty. */
function eventLine(cells: Partial<Readonly<Record<EventColumn, string>>>): string {
  return EVENTS_EXPORT.columns.map((column) => cells[column] ?? '').join(',');
}

const SAVED_LINE = EVENTS_EXPORT.toRow(HACK_NIGHT);

/** Chooses a CSV file with these lines through the page's file button. */
async function chooseFile(label: string, lines: readonly string[]) {
  const file = new File([lines.join('\r\n')], 'events.csv', { type: 'text/csv' });
  await userEvent.upload(await screen.findByLabelText(label), file);
}

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  // Only the clock's date is faked, so "upcoming" is stable and user events still run in real time.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-15T17:00:00Z'));
  vi.mocked(listBuildings).mockResolvedValue([
    { code: 'BA', name: 'Bricker Academic' },
    { code: 'N', name: 'Science' },
  ]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ImportEventsPage', () => {
  const FILE = [
    EVENTS_HEADER,
    eventLine({ ...SAVED_LINE, date: '2026-11-21' }),
    eventLine({ title: 'CP312 Review', date: '2026-12-01', category: 'Review session', building_code: 'N', room: '2085' }),
  ];

  it('is linked from the Events page', async () => {
    vi.mocked(listEvents).mockResolvedValue([HACK_NIGHT]);
    renderApp('/events');

    expect(await screen.findByRole('link', { name: 'Import CSV' })).toHaveAttribute('href', '/events/import');
  });

  it('lists every new and updated event on the print order, with what changes, before saving', async () => {
    vi.mocked(listEvents).mockResolvedValue([HACK_NIGHT]);
    renderApp('/events/import');

    await chooseFile('Choose a CSV file', FILE);

    const order = await screen.findByRole('region', { name: 'Print order' });
    expect(order).toHaveTextContent('events.csv');
    expect(within(order).getByRole('link', { name: 'Row 2 Hack Night Updated' })).toHaveAttribute('href', '#import-row-2');
    expect(order).toHaveTextContent('date → Sat, Nov 21');
    expect(within(order).getByRole('link', { name: 'Row 3 CP312 Review New' })).toBeInTheDocument();
    expect(order).toHaveTextContent('Review session · Tue, Dec 1 · N2085');
    expect(order).toHaveTextContent('To print1 new event and 1 updated event');
    const press = screen.getByRole('region', { name: 'What the import will print' });
    expect(within(press).getByRole('heading', { name: 'Hack Night' })).toBeInTheDocument();
    expect(within(press).getByRole('heading', { name: 'CP312 Review' })).toBeInTheDocument();
    expect(importEvents).not.toHaveBeenCalled();
  });

  it('opens an event to show every field, the old value struck out next to the new', async () => {
    vi.mocked(listEvents).mockResolvedValue([HACK_NIGHT]);
    renderApp('/events/import');
    await chooseFile('Choose a CSV file', FILE);

    await userEvent.click(await screen.findByRole('button', { name: 'Hack Night: show the details' }));

    const details = screen.getByRole('dialog', { name: 'Hack Night' });
    expect(details).toHaveTextContent('Updated Row 2');
    expect(within(details).getByRole('deletion')).toHaveTextContent('Fri, Nov 20');
    expect(within(details).getByRole('insertion')).toHaveTextContent('Sat, Nov 21');
    expect(details).toHaveTextContent('Where' + 'BA201');

    await userEvent.click(within(details).getByRole('button', { name: 'Back to the events' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows a new event in full, its whole description included', async () => {
    vi.mocked(listEvents).mockResolvedValue([HACK_NIGHT]);
    renderApp('/events/import');
    await chooseFile('Choose a CSV file', [
      EVENTS_HEADER,
      eventLine({ title: 'CP312 Review', date: '2026-12-01', category: 'review', description: 'Bring your notes and every question you have.' }),
    ]);

    await userEvent.click(await screen.findByRole('button', { name: 'CP312 Review: show the details' }));

    const details = screen.getByRole('dialog', { name: 'CP312 Review' });
    expect(details).toHaveTextContent('New Row 2');
    expect(details).toHaveTextContent('Bring your notes and every question you have.');
    expect(within(details).queryByRole('deletion')).not.toBeInTheDocument();
  });

  it('imports them all at once, then stamps them issued', async () => {
    vi.mocked(listEvents).mockResolvedValue([HACK_NIGHT]);
    vi.mocked(importEvents).mockResolvedValue();
    renderApp('/events/import');
    await chooseFile('Choose a CSV file', FILE);

    await userEvent.click(await screen.findByRole('button', { name: 'Import 2 events' }));

    expect(importEvents).toHaveBeenCalledWith({
      added: [expect.objectContaining({ title: 'CP312 Review', date: '2026-12-01', category: 'review', buildingCode: 'N', room: '2085' })],
      changed: [
        {
          id: HACK_NIGHT.id,
          fields: expect.objectContaining({ title: 'Hack Night', date: '2026-11-21', startTime: '19:30:00', buildingCode: 'BA', room: '201' }),
        },
      ],
    });
    const done = await screen.findByRole('status');
    expect(done).toHaveTextContent('Imported 1 new event and 1 updated event.');
    expect(within(done).getByRole('link', { name: 'Back to Events' })).toHaveAttribute('href', '/events');
    expect(screen.queryByRole('button', { name: /show the details/ })).not.toBeInTheDocument();
  });

  it('sends the order back with every problem by row, and offers no way to import', async () => {
    vi.mocked(listEvents).mockResolvedValue([HACK_NIGHT]);
    renderApp('/events/import');

    await chooseFile('Choose a CSV file', [
      EVENTS_HEADER,
      eventLine({ date: '2026-12-01', category: 'social' }),
      eventLine({ id: '00000000-0000-0000-0000-000000000000', title: 'Gone', date: '2026-12-01', category: 'social' }),
    ]);

    expect(await screen.findByRole('alert')).toHaveTextContent("The press won't run this one.");
    const order = screen.getByRole('region', { name: 'Print order' });
    expect(order).toHaveTextContent('Row 2 Give the event a title.');
    expect(order).toHaveTextContent('Row 3 Nothing saved has this id.');
    expect(order).toHaveTextContent("Can't print yet2 problems");
    expect(screen.queryByRole('button', { name: /^Import/ })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Choose the file again')).toBeInTheDocument();
  });

  it('says so when the file matches what is saved', async () => {
    vi.mocked(listEvents).mockResolvedValue([HACK_NIGHT]);
    renderApp('/events/import');

    await chooseFile('Choose a CSV file', [EVENTS_HEADER, eventLine(SAVED_LINE)]);

    expect(await screen.findByText("Every row matches what's saved, so there is nothing to print.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Import/ })).not.toBeInTheDocument();
  });

  it('keeps the order and says nothing was changed when the import fails', async () => {
    vi.mocked(listEvents).mockResolvedValue([HACK_NIGHT]);
    vi.mocked(importEvents).mockRejectedValue(new UnavailableError("The import couldn't be saved, so nothing was changed."));
    renderApp('/events/import');
    await chooseFile('Choose a CSV file', FILE);

    await userEvent.click(await screen.findByRole('button', { name: 'Import 2 events' }));

    expect(await screen.findByRole('alert')).toHaveTextContent("The import couldn't be saved, so nothing was changed.");
    expect(screen.getByRole('button', { name: 'Import 2 events' })).toBeEnabled();
    expect(screen.getByRole('region', { name: 'What the import will print' })).toBeInTheDocument();
  });

  it("can't check a file until the saved events have loaded", async () => {
    vi.mocked(listEvents).mockRejectedValue(new UnavailableError('Events could not be loaded.'));
    renderApp('/events/import');

    expect(await screen.findByRole('alert')).toHaveTextContent('Events could not be loaded.');
    expect(screen.queryByLabelText('Choose a CSV file')).not.toBeInTheDocument();
  });
});

describe('ImportTeamPage', () => {
  it('is linked from the Team page', async () => {
    vi.mocked(listTeam).mockResolvedValue([SAM]);
    renderApp('/team');

    expect(await screen.findByRole('link', { name: 'Import CSV' })).toHaveAttribute('href', '/team/import');
  });

  it('shows new and updated members as crew badges on the order, then imports them', async () => {
    vi.mocked(listTeam).mockResolvedValue([SAM]);
    vi.mocked(importTeam).mockResolvedValue();
    renderApp('/team/import');

    await chooseFile('Choose a CSV file', [
      'id,name,role,department,is_public,github_url,linkedin_url',
      `${SAM.id},Sam Rivera,VP Engineering,Engineering,FALSE,,`,
      ',Alex Chen,,Academics,TRUE,,',
    ]);

    const order = await screen.findByRole('region', { name: 'Print order' });
    expect(within(order).getByRole('link', { name: 'Row 2 Sam Rivera Updated' })).toBeInTheDocument();
    expect(order).toHaveTextContent('on the site → hidden');
    const press = screen.getByRole('region', { name: 'What the import will print' });
    expect(within(press).getByRole('heading', { name: 'Alex Chen' })).toBeInTheDocument();
    expect(within(press).getByRole('heading', { name: 'Sam Rivera' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Import 2 members' }));

    expect(importTeam).toHaveBeenCalledWith({
      added: [{ name: 'Alex Chen', role: null, department: 'Academics', githubUrl: null, linkedinUrl: null, isPublic: true }],
      changed: [
        { id: SAM.id, fields: { name: 'Sam Rivera', role: 'VP Engineering', department: 'Engineering', githubUrl: null, linkedinUrl: null, isPublic: false } },
      ],
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 new member and 1 updated member.');
  });

  it('refuses a department the team form refuses', async () => {
    vi.mocked(listTeam).mockResolvedValue([SAM]);
    renderApp('/team/import');

    await chooseFile('Choose a CSV file', ['id,name,role,department,is_public,github_url,linkedin_url', ',Alex Chen,,Science,true,,']);

    expect(await screen.findByRole('region', { name: 'Print order' })).toHaveTextContent('Row 2 Use one of the departments:');
  });
});

describe('ImportGuestsPage', () => {
  const HEADER = 'id,name,title,company,link_url';

  beforeEach(() => {
    vi.mocked(listGuests).mockResolvedValue([ALEX]);
    vi.mocked(listCompanies).mockResolvedValue([GOOGLE]);
  });

  it('is linked from the Guests page', async () => {
    vi.mocked(listGuestBook).mockResolvedValue([]);
    renderApp('/guests');

    expect(await screen.findByRole('link', { name: 'Import CSV' })).toHaveAttribute('href', '/guests/import');
  });

  it("finds each guest's company by name, shows the guests on the order, then imports them", async () => {
    vi.mocked(importGuests).mockResolvedValue();
    renderApp('/guests/import');

    await chooseFile('Choose a CSV file', [HEADER, `${ALEX.id},Alex Astrum,Staff Engineer,Google,`, ',Mubin Qureshi,,google,']);

    const order = await screen.findByRole('region', { name: 'Print order' });
    expect(within(order).getByRole('link', { name: 'Row 2 Alex Astrum Updated' })).toBeInTheDocument();
    expect(order).toHaveTextContent('title → Staff Engineer');
    expect(within(screen.getByRole('region', { name: 'What the import will print' })).getByText('Mubin Qureshi')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Import 2 guests' }));

    expect(importGuests).toHaveBeenCalledWith({
      added: [{ name: 'Mubin Qureshi', title: null, companyId: GOOGLE.id, linkUrl: null }],
      changed: [{ id: ALEX.id, fields: { name: 'Alex Astrum', title: 'Staff Engineer', companyId: GOOGLE.id, linkUrl: null } }],
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 new guest and 1 updated guest.');
  });

  it('says to add a company first when a row names one that is not saved', async () => {
    renderApp('/guests/import');

    await chooseFile('Choose a CSV file', [HEADER, ',Mubin Qureshi,,Stripe,']);

    expect(await screen.findByRole('region', { name: 'Print order' })).toHaveTextContent(
      "Row 2 There's no company called Stripe. Add it on Companies first, or leave company empty.",
    );
  });
});

describe('ImportCompaniesPage', () => {
  beforeEach(() => {
    vi.mocked(listCompanies).mockResolvedValue([GOOGLE]);
    vi.mocked(listGuests).mockResolvedValue([]);
  });

  it('is linked from the Companies page', async () => {
    renderApp('/guests/companies');

    expect(await screen.findByRole('link', { name: 'Import CSV' })).toHaveAttribute('href', '/guests/companies/import');
  });

  it('shows new and changed companies on the order, then imports them', async () => {
    vi.mocked(importCompanies).mockResolvedValue();
    renderApp('/guests/companies/import');

    await chooseFile('Choose a CSV file', ['id,name,colour,link', `${GOOGLE.id},Google,#34A853,`, ',Shopify,#95bf47,https://www.shopify.com']);

    const order = await screen.findByRole('region', { name: 'Print order' });
    expect(order).toHaveTextContent('colour → #34a853');
    expect(within(order).getByRole('link', { name: 'Row 3 Shopify New' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Import 2 companies' }));

    expect(importCompanies).toHaveBeenCalledWith({
      added: [{ name: 'Shopify', colour: '#95bf47', link: 'https://www.shopify.com' }],
      changed: [{ id: GOOGLE.id, fields: { name: 'Google', colour: '#34a853', link: null } }],
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Imported 1 new company and 1 updated company.');
  });

  it("can't check a file until the companies have loaded", async () => {
    vi.mocked(listCompanies).mockRejectedValue(new UnavailableError('Companies could not be loaded.'));
    renderApp('/guests/companies/import');

    expect(await screen.findByRole('alert')).toHaveTextContent('Companies could not be loaded.');
    expect(screen.queryByLabelText('Choose a CSV file')).not.toBeInTheDocument();
  });
});
