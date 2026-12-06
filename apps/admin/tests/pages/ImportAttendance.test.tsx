import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { importAttendance, listAttendance, watchAttendance } from '../../src/lib/data/attendance';
import { getEvent } from '../../src/lib/data/events';
import { UnavailableError } from '../../src/lib/server/errors';
import type { Attendee } from '../../src/types/attendance';
import { sampleEvent } from '../fixtures/events';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/events');
vi.mock('../../src/lib/data/attendance');

const GAME_NIGHT = sampleEvent({ id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e', title: 'Game Night', date: '2026-12-10' });
const AT_IMPORT = `/events/${GAME_NIGHT.id}/attendance/import`;
const AT_CHECKIN = `/events/${GAME_NIGHT.id}?tab=checkin`;

const PRIYA: Attendee = {
  id: '4e2a9c1b-6d3f-4b8a-9e7c-5f1d2a3b4c6e',
  eventId: GAME_NIGHT.id,
  firstName: 'Priya',
  lastName: 'Natarajan',
  email: 'nata1234@mylaurier.ca',
  answers: {},
  source: 'qr',
  addedBy: null,
  createdAt: '2026-12-10T23:05:00Z',
};

// A Google Form's responses: its own headings, an extra question, and Priya, who is already on the list.
const FORM_FILE = [
  'Timestamp,Email address,First name,Last name,What year are you in?',
  '12/10/2026 18:02:11,rive5678@mylaurier.ca,Sam,Rivera,2nd year',
  '12/10/2026 18:03:40,nata1234@mylaurier.ca,Priya,Natarajan,3rd year',
  '12/10/2026 18:04:02,jchen@wlu.ca,Jordan,Chen,',
];

// The edit page loads lazily, so its first render can take longer than a find's usual second on a busy run.
const FIRST_RENDER = { timeout: 3000 };

async function chooseFile(label: string, lines: readonly string[]) {
  const file = new File([lines.join('\r\n')], 'responses.csv', { type: 'text/csv' });
  await userEvent.upload(await screen.findByLabelText(label, {}, FIRST_RENDER), file);
}

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(getEvent).mockResolvedValue(GAME_NIGHT);
  vi.mocked(listAttendance).mockResolvedValue([PRIYA]);
  vi.mocked(watchAttendance).mockReturnValue(() => {});
  vi.mocked(importAttendance).mockResolvedValue({ added: 2, skipped: 0 });
});

describe('ImportAttendancePage', () => {
  it('names the event and leads back to its Check-in tab', async () => {
    renderApp(AT_IMPORT);

    expect(await screen.findByRole('heading', { name: 'Import attendance' }, FIRST_RENDER)).toBeInTheDocument();
    expect(await screen.findByText('Game Night')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Check-in/ })).toHaveAttribute('href', AT_CHECKIN);
  });

  it("lists everyone new from a Google Form with their answers, and skips who's already on the list", async () => {
    renderApp(AT_IMPORT);
    await chooseFile('Choose a CSV file', FORM_FILE);

    const order = await screen.findByRole('region', { name: 'Print order' });
    expect(order).toHaveTextContent('responses.csv');
    expect(within(order).getByRole('link', { name: 'Row 2 Sam Rivera New' })).toHaveAttribute('href', '#import-row-2');
    expect(within(order).getByRole('link', { name: 'Row 4 Jordan Chen New' })).toBeInTheDocument();
    expect(order).toHaveTextContent('1 person already on the list, so skipped');
    expect(order).toHaveTextContent('To add2 people');

    const press = screen.getByRole('region', { name: 'Who the import will add' });
    expect(press).toHaveTextContent('rive5678@mylaurier.ca');
    expect(press).toHaveTextContent('What year are you in?2nd year');
    expect(press).not.toHaveTextContent('Priya');
    expect(importAttendance).not.toHaveBeenCalled();
  });

  it('imports them all at once, then says how many were added', async () => {
    renderApp(AT_IMPORT);
    await chooseFile('Choose a CSV file', FORM_FILE);

    await userEvent.click(await screen.findByRole('button', { name: 'Import 2 people' }));

    expect(importAttendance).toHaveBeenCalledWith(GAME_NIGHT.id, [
      expect.objectContaining({ firstName: 'Sam', lastName: 'Rivera', email: 'rive5678@mylaurier.ca' }),
      expect.objectContaining({ firstName: 'Jordan', lastName: 'Chen', email: 'jchen@wlu.ca' }),
    ]);
    const done = await screen.findByRole('status');
    expect(done).toHaveTextContent('Added 2 people to the list.');
    expect(within(done).getByRole('link', { name: 'Back to Check-in' })).toHaveAttribute('href', AT_CHECKIN);
    expect(screen.getByRole('region', { name: 'Who was added' })).toBeInTheDocument();
  });

  it("says when the import couldn't be saved, and keeps Import to try again", async () => {
    vi.mocked(importAttendance).mockRejectedValue(new UnavailableError('The list could not be imported.'));
    renderApp(AT_IMPORT);
    await chooseFile('Choose a CSV file', FORM_FILE);

    await userEvent.click(await screen.findByRole('button', { name: 'Import 2 people' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The list could not be imported.');
    expect(screen.getByRole('button', { name: 'Import 2 people' })).toBeEnabled();
  });

  it('sends the file back with every problem by row, and offers no way to import', async () => {
    renderApp(AT_IMPORT);
    await chooseFile('Choose a CSV file', [
      'First name,Last name,Email',
      'Sam,Rivera,sam@gmail.com',
      ',Chen,jchen@wlu.ca',
    ]);

    expect(await screen.findByRole('alert')).toHaveTextContent("The press won't run this one.");
    const order = screen.getByRole('region', { name: 'Print order' });
    expect(order).toHaveTextContent("Row 2 This isn't a Laurier email");
    expect(order).toHaveTextContent('Row 3 Enter their first name.');
    expect(screen.queryByRole('button', { name: /^Import/ })).not.toBeInTheDocument();
  });

  it('has nothing to import when everyone in the file is already on the list', async () => {
    renderApp(AT_IMPORT);
    await chooseFile('Choose a CSV file', ['First name,Last name,Email', 'Priya,Natarajan,NATA1234@mylaurier.ca']);

    expect(
      await screen.findByText('Everyone in this file is already on the list, so there is nothing to print.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Import/ })).not.toBeInTheDocument();
  });

  it('says when there is no such event', async () => {
    vi.mocked(getEvent).mockResolvedValue(null);
    renderApp(AT_IMPORT);

    expect(await screen.findByText(/There's no event at this address/, {}, FIRST_RENDER)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Events' })).toHaveAttribute('href', '/events');
    expect(screen.queryByLabelText('Choose a CSV file')).not.toBeInTheDocument();
  });
});
