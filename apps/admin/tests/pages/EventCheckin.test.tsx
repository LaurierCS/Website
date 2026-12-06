import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { copyCardImage, downloadCardImage } from '../../src/lib/checkin/card-image';
import { addAttendee, listAttendance, removeAttendee, watchAttendance } from '../../src/lib/data/attendance';
import { listBuildings } from '../../src/lib/data/buildings';
import { getEventCheckin, newCheckinCode, setCheckinEnabled, setCheckinFormUrl } from '../../src/lib/data/checkin';
import { listCompanies } from '../../src/lib/data/companies';
import { listDocuments } from '../../src/lib/data/event-documents';
import { listHosts } from '../../src/lib/data/event-hosts';
import { listPartners } from '../../src/lib/data/event-partners';
import { listRelated } from '../../src/lib/data/event-related';
import { listTopics } from '../../src/lib/data/event-topics';
import { getEvent, listEvents } from '../../src/lib/data/events';
import { ConflictError, UnavailableError } from '../../src/lib/server/errors';
import { clubToday } from '../../src/lib/time/dates';
import { downloadFile } from '../../src/lib/ui/download';
import { type Attendee, type EventCheckin, NO_CHECKIN } from '../../src/types/attendance';
import { sampleEvent } from '../fixtures/events';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/events');
vi.mock('../../src/lib/data/buildings');
vi.mock('../../src/lib/data/event-topics');
vi.mock('../../src/lib/data/event-partners');
vi.mock('../../src/lib/data/companies');
vi.mock('../../src/lib/data/event-documents');
vi.mock('../../src/lib/data/event-related');
vi.mock('../../src/lib/data/event-hosts');
vi.mock('../../src/lib/data/checkin');
vi.mock('../../src/lib/data/attendance');
// jsdom can't draw the card as an image, so copying and saving it are checked by what they are asked to do.
vi.mock('../../src/lib/checkin/card-image');
vi.mock('../../src/lib/ui/download');

const GAME_NIGHT = sampleEvent({
  id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e',
  title: 'Game Night',
  date: '2026-12-10',
  slug: 'game-night-2026',
});
const AT_CHECKIN = `/events/${GAME_NIGHT.id}?tab=checkin`;

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

const OPEN: EventCheckin = {
  settings: { enabled: true, code: 'KQRT', formUrl: null },
  window: { opensAt: minutesFromNow(-30), closesAt: minutesFromNow(120) },
};

const attendee = (firstName: string, lastName: string, minutesAgo: number, more: Partial<Attendee> = {}): Attendee => ({
  id: crypto.randomUUID(),
  eventId: GAME_NIGHT.id,
  firstName,
  lastName,
  email: `${lastName.slice(0, 4).toLowerCase().padEnd(4, 'x')}1234@mylaurier.ca`,
  answers: {},
  source: 'qr',
  addedBy: null,
  createdAt: minutesFromNow(-minutesAgo),
  ...more,
});

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(getEvent).mockResolvedValue(GAME_NIGHT);
  vi.mocked(listEvents).mockResolvedValue([GAME_NIGHT]);
  vi.mocked(listBuildings).mockResolvedValue([]);
  vi.mocked(listTopics).mockResolvedValue([]);
  vi.mocked(listPartners).mockResolvedValue([]);
  vi.mocked(listCompanies).mockResolvedValue([]);
  vi.mocked(listDocuments).mockResolvedValue([]);
  vi.mocked(listRelated).mockResolvedValue([]);
  vi.mocked(listHosts).mockResolvedValue([]);
  vi.mocked(getEventCheckin).mockResolvedValue(OPEN);
  vi.mocked(listAttendance).mockResolvedValue([attendee('Sam', 'Rivera', 0.5), attendee('Priya', 'Natarajan', 5)]);
  vi.mocked(watchAttendance).mockReturnValue(() => {});
  vi.mocked(setCheckinEnabled).mockResolvedValue();
  vi.mocked(newCheckinCode).mockResolvedValue('MNPQ');
  vi.mocked(setCheckinFormUrl).mockResolvedValue();
  vi.mocked(copyCardImage).mockResolvedValue();
  vi.mocked(downloadCardImage).mockResolvedValue();
  vi.mocked(addAttendee).mockResolvedValue();
  vi.mocked(removeAttendee).mockResolvedValue();
});

// The edit page loads lazily, so its first render can take longer than a find's usual second on a busy run.
const FIRST_RENDER = { timeout: 3000 };
const doorClicker = () => screen.findByRole('region', { name: 'Check-in at the door' }, FIRST_RENDER);

describe('the Check-in tab', () => {
  it('shows that check-in is open, how many are in, the code and the card for the slides', async () => {
    renderApp(AT_CHECKIN);
    const clicker = await doorClicker();

    expect(screen.getByRole('tab', { name: 'Check-in (open now)' })).toHaveAttribute('aria-selected', 'true');
    expect(within(clicker).getByRole('status')).toHaveTextContent(/Check-in open · closes \d{1,2}:\d{2} [AP]M/);
    expect(within(clicker).getByRole('switch', { name: 'Check-in for this event' })).toBeChecked();
    expect(await within(clicker).findByText('2 in the room')).toBeInTheDocument();
    expect(within(clicker).getByText('+1 in the last minute')).toBeInTheDocument();
    expect(within(clicker).getByText(/^Last: Sam Rivera, /)).toBeInTheDocument();
    expect(within(clicker).getByText('KQRT')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'QR code that checks people in with the code KQRT' })).toBeInTheDocument();
  });

  it('keeps the dot off the tab while check-in is off, and turns it on with the switch', async () => {
    vi.mocked(getEventCheckin).mockResolvedValue({ settings: NO_CHECKIN, window: OPEN.window });
    renderApp(AT_CHECKIN);
    const clicker = await doorClicker();

    expect(screen.getByRole('tab', { name: 'Check-in' })).toBeInTheDocument();
    expect(within(clicker).getByRole('status')).toHaveTextContent('Check-in is off');
    expect(within(clicker).getByText('Turn check-in on to get a code.')).toBeInTheDocument();
    expect(screen.getByText('Turn check-in on and the card appears here.')).toBeInTheDocument();

    await userEvent.click(within(clicker).getByRole('switch', { name: 'Check-in for this event' }));

    expect(setCheckinEnabled).toHaveBeenCalledWith(GAME_NIGHT.id, true, null);
  });

  it('says when check-in will open on a later day', async () => {
    const nextWeek = 60 * 24 * 8;
    vi.mocked(getEventCheckin).mockResolvedValue({
      ...OPEN,
      window: { opensAt: minutesFromNow(nextWeek), closesAt: minutesFromNow(nextWeek + 180) },
    });
    renderApp(AT_CHECKIN);

    expect(within(await doorClicker()).getByRole('status')).toHaveTextContent(/Check-in opens \w{3}, \w{3} \d{1,2} at /);
  });

  it('says an event needs a start time before check-in can open', async () => {
    vi.mocked(getEventCheckin).mockResolvedValue({ ...OPEN, window: null });
    renderApp(AT_CHECKIN);

    expect(within(await doorClicker()).getByRole('status')).toHaveTextContent('Set a start time to use check-in');
  });

  it('greys out the switch once the event has ended', async () => {
    const ended = { opensAt: minutesFromNow(-240), closesAt: minutesFromNow(-60) };
    vi.mocked(getEventCheckin).mockResolvedValue({ ...OPEN, window: ended });
    renderApp(AT_CHECKIN);
    const clicker = await doorClicker();

    expect(within(clicker).getByRole('status')).toHaveTextContent('Closed, the event has ended');
    expect(within(clicker).getByRole('switch', { name: 'Check-in for this event' })).toBeDisabled();
  });

  it('says why the switch could not turn check-in off', async () => {
    vi.mocked(setCheckinEnabled).mockRejectedValue(new UnavailableError("Check-in couldn't be turned off."));
    renderApp(AT_CHECKIN);
    const clicker = await doorClicker();

    await userEvent.click(within(clicker).getByRole('switch', { name: 'Check-in for this event' }));

    expect(await within(clicker).findByRole('alert')).toHaveTextContent("Check-in couldn't be turned off.");
  });

  it('asks before making a new code, and makes nothing when cancelled', async () => {
    renderApp(AT_CHECKIN);
    await userEvent.click(within(await doorClicker()).getByRole('button', { name: 'New code' }));

    const dialog = screen.getByRole('dialog', { name: 'Make a new code?' });
    expect(dialog).toHaveTextContent('KQRT and the QR code on the slides stop working straight away.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(newCheckinCode).not.toHaveBeenCalled();
  });

  it('makes a new code once confirmed', async () => {
    renderApp(AT_CHECKIN);
    await userEvent.click(within(await doorClicker()).getByRole('button', { name: 'New code' }));
    await userEvent.click(screen.getByRole('button', { name: 'Make a new code' }));

    expect(newCheckinCode).toHaveBeenCalledWith(GAME_NIGHT.id);
    expect(await screen.findByRole('button', { name: 'New code' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the question open with the reason when a new code could not be made', async () => {
    const failure = "A new code couldn't be made, so the current one still works.";
    vi.mocked(newCheckinCode).mockRejectedValue(new UnavailableError(failure));
    renderApp(AT_CHECKIN);
    await userEvent.click(within(await doorClicker()).getByRole('button', { name: 'New code' }));
    await userEvent.click(screen.getByRole('button', { name: 'Make a new code' }));

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(failure);
  });

  it('saves a Google Form link, and refuses one that is not a full link', async () => {
    renderApp(AT_CHECKIN);
    await userEvent.click(within(await doorClicker()).getByRole('button', { name: 'Use a Google Form instead' }));
    const sheet = screen.getByRole('dialog', { name: 'Use a Google Form' });
    const field = within(sheet).getByLabelText('Google Form link');

    await userEvent.type(field, 'forms.gle/abc');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save link' }));
    expect(field).toHaveAccessibleDescription(/Paste the form's full link, starting with https:\/\//);
    expect(setCheckinFormUrl).not.toHaveBeenCalled();

    await userEvent.clear(field);
    await userEvent.type(field, 'https://forms.gle/abc');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save link' }));

    expect(setCheckinFormUrl).toHaveBeenCalledWith(GAME_NIGHT.id, 'https://forms.gle/abc');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('goes back to checking people in here', async () => {
    vi.mocked(getEventCheckin).mockResolvedValue({ ...OPEN, settings: { ...OPEN.settings, formUrl: 'https://forms.gle/abc' } });
    renderApp(AT_CHECKIN);
    await userEvent.click(within(await doorClicker()).getByRole('button', { name: /Sending people to a Google Form/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Check people in here instead' }));

    expect(setCheckinFormUrl).toHaveBeenCalledWith(GAME_NIGHT.id, null);
  });

  it('copies the card for the slides and says so', async () => {
    renderApp(AT_CHECKIN);
    await doorClicker();
    await userEvent.click(screen.getByRole('button', { name: 'Copy image' }));

    expect(copyCardImage).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(screen.getByText('Card copied. Paste it into the slide.')).toBeInTheDocument();
  });

  it('suggests downloading when the card could not be copied', async () => {
    vi.mocked(copyCardImage).mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    renderApp(AT_CHECKIN);
    await doorClicker();
    await userEvent.click(screen.getByRole('button', { name: 'Copy image' }));

    expect(await screen.findByRole('alert')).toHaveTextContent("The card couldn't be copied. Download it instead");
  });

  it("downloads the card named after the event's link", async () => {
    renderApp(AT_CHECKIN);
    await doorClicker();
    await userEvent.click(screen.getByRole('button', { name: 'Download PNG' }));

    expect(downloadCardImage).toHaveBeenCalledWith(expect.any(HTMLElement), 'checkin-game-night-2026.png');
  });

  it('says when the download failed', async () => {
    vi.mocked(downloadCardImage).mockRejectedValue(new Error('No canvas'));
    renderApp(AT_CHECKIN);
    await doorClicker();
    await userEvent.click(screen.getByRole('button', { name: 'Download PNG' }));

    expect(await screen.findByRole('alert')).toHaveTextContent("The card couldn't be saved. Try again.");
  });

  it('offers to try again when check-in could not be loaded', async () => {
    vi.mocked(getEventCheckin).mockRejectedValueOnce(new UnavailableError("This event's check-in couldn't be loaded."));
    renderApp(AT_CHECKIN);

    const failure = await screen.findByRole('alert', {}, FIRST_RENDER);
    expect(failure).toHaveTextContent("This event's check-in couldn't be loaded.");
    await userEvent.click(within(failure).getByRole('button', { name: 'Try again' }));

    expect(await doorClicker()).toBeInTheDocument();
  });

  it('puts the dot on the tab the moment check-in opens', async () => {
    vi.mocked(getEventCheckin).mockResolvedValue({
      ...OPEN,
      window: { opensAt: new Date(Date.now() + 500).toISOString(), closesAt: minutesFromNow(120) },
    });
    renderApp(`/events/${GAME_NIGHT.id}`);

    expect(await screen.findByRole('tab', { name: 'Check-in' }, FIRST_RENDER)).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Check-in (open now)' }, { timeout: 2000 })).toBeInTheDocument();
  });

  it('only watches the list while the tab is open', async () => {
    renderApp(`/events/${GAME_NIGHT.id}`);
    await screen.findByRole('tab', { name: 'Check-in (open now)' }, FIRST_RENDER);

    expect(watchAttendance).not.toHaveBeenCalled();
  });
});

describe('the door list', () => {
  const doorList = async () => screen.findByRole('region', { name: 'Door list' }, FIRST_RENDER);
  /** The table wide screens show; phones get the same people as rows. */
  const table = async () => within(await doorList()).findByRole('table');
  const lastNamesIn = (shown: HTMLElement) =>
    within(shown)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[1]?.textContent);

  it('shows everyone newest first, how they got in, and the person who just came in', async () => {
    vi.mocked(listAttendance).mockResolvedValue([
      attendee('Priya', 'Natarajan', 3),
      attendee('Sam', 'Rivera', 0.5),
      attendee('Ana', 'Ferreira', 10, { source: 'manual', addedBy: 'Sam Rivera', email: 'aferreira@wlu.ca' }),
    ]);
    renderApp(AT_CHECKIN);
    const shown = await table();
    const rows = within(shown).getAllByRole('row').slice(1);

    expect(within(shown).getByRole('columnheader', { name: 'Checked in' })).toHaveAttribute('aria-sort', 'descending');
    expect(lastNamesIn(shown)).toEqual(['Rivera', 'Natarajan', 'Ferreira']);
    expect(rows[0]).toHaveTextContent('· just now');
    expect(rows[1]).not.toHaveTextContent('just now');
    expect(rows[2]).toHaveTextContent('Admin: Sam Rivera');
    expect(within(await doorList()).getByRole('list')).toHaveTextContent('rive1234');
  });

  it('sorts by a column when its header is pressed, and back the other way', async () => {
    vi.mocked(listAttendance).mockResolvedValue([
      attendee('Sam', 'Rivera', 1),
      attendee('Jordan', 'Li', 2),
      attendee('Priya', 'Natarajan', 3),
    ]);
    renderApp(AT_CHECKIN);
    const shown = await table();

    await userEvent.click(within(shown).getByRole('button', { name: 'Last name' }));
    expect(lastNamesIn(shown)).toEqual(['Li', 'Natarajan', 'Rivera']);
    expect(within(shown).getByRole('columnheader', { name: 'Last name' })).toHaveAttribute('aria-sort', 'ascending');

    await userEvent.click(within(shown).getByRole('button', { name: 'Last name' }));
    expect(lastNamesIn(shown)).toEqual(['Rivera', 'Natarajan', 'Li']);
  });

  it('shows the latest five until Show all', async () => {
    const names = ['Ana', 'Ben', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus'];
    vi.mocked(listAttendance).mockResolvedValue(names.map((name, index) => attendee(name, `Person${name}`, index + 2)));
    renderApp(AT_CHECKIN);
    const shown = await table();
    expect(within(shown).getAllByRole('row')).toHaveLength(1 + 5);

    await userEvent.click(within(await doorList()).getByRole('button', { name: 'Show all 7' }));
    expect(within(shown).getAllByRole('row')).toHaveLength(1 + 7);
  });

  it('adds a column for each Google Form question, and shows all of someone when their name is pressed', async () => {
    const answer = 'Interested in the hackathon, and in volunteering at the next career fair if there is room.';
    vi.mocked(listAttendance).mockResolvedValue([
      attendee('Sam', 'Rivera', 2, { source: 'import', answers: { 'Anything else?': answer } }),
    ]);
    renderApp(AT_CHECKIN);
    const shown = await table();

    expect(within(shown).getByRole('columnheader', { name: 'Anything else?' })).toBeInTheDocument();
    await userEvent.click(within(shown).getByRole('button', { name: 'See all of Sam Rivera' }));

    const sheet = screen.getByRole('dialog', { name: 'Sam Rivera' });
    expect(sheet).toHaveTextContent('rive1234@mylaurier.ca');
    expect(sheet).toHaveTextContent('Imported');
    expect(sheet).toHaveTextContent(answer);
  });

  /** Opens "Add someone" and fills in a name and username. */
  async function fillAddSheet(firstName: string, lastName: string, username: string) {
    await userEvent.click(within(await doorList()).getAllByRole('button', { name: 'Add attendee' })[0]!);
    const sheet = screen.getByRole('dialog', { name: 'Add someone' });
    await userEvent.type(within(sheet).getByLabelText('First name'), firstName);
    await userEvent.type(within(sheet).getByLabelText('Last name'), lastName);
    await userEvent.type(within(sheet).getByLabelText('Laurier username'), username);
    return sheet;
  }

  it('adds someone by their Laurier username, as the signed-in exec', async () => {
    renderApp(AT_CHECKIN);
    const sheet = await fillAddSheet('Jordan', 'Li', 'LIXX2087');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add to the list' }));

    expect(addAttendee).toHaveBeenCalledWith(
      GAME_NIGHT.id,
      { firstName: 'Jordan', lastName: 'Li', username: 'lixx2087', domain: 'mylaurier.ca' },
      'Sam Rivera',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it("checks the username against the domain's rule before adding", async () => {
    renderApp(AT_CHECKIN);
    const sheet = await fillAddSheet('Ana', 'Ferreira', 'aferreira');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add to the list' }));

    expect(within(sheet).getByLabelText('Laurier username')).toHaveAccessibleDescription(/4 letters and 4 numbers/);
    expect(addAttendee).not.toHaveBeenCalled();

    await userEvent.selectOptions(within(sheet).getByRole('combobox', { name: 'Email domain' }), '@wlu.ca');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add to the list' }));
    expect(addAttendee).toHaveBeenCalledWith(
      GAME_NIGHT.id,
      { firstName: 'Ana', lastName: 'Ferreira', username: 'aferreira', domain: 'wlu.ca' },
      'Sam Rivera',
    );
  });

  it('says when someone is already on the list', async () => {
    const already = 'lixx2087@mylaurier.ca is already checked in.';
    vi.mocked(addAttendee).mockRejectedValue(new ConflictError(already, 'username'));
    renderApp(AT_CHECKIN);
    const sheet = await fillAddSheet('Jordan', 'Li', 'lixx2087');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add to the list' }));

    expect(await within(sheet).findByText(already)).toBeInTheDocument();
    expect(within(sheet).getByLabelText('Laurier username')).toHaveAttribute('aria-invalid', 'true');
  });

  it('asks before taking someone off the list, and leaves them on when cancelled', async () => {
    const sam = attendee('Sam', 'Rivera', 2);
    vi.mocked(listAttendance).mockResolvedValue([sam]);
    renderApp(AT_CHECKIN);
    const shown = await table();

    await userEvent.click(within(shown).getByRole('button', { name: 'Remove Sam Rivera' }));
    const dialog = screen.getByRole('dialog', { name: 'Take Sam Rivera off the list?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(removeAttendee).not.toHaveBeenCalled();

    await userEvent.click(within(shown).getByRole('button', { name: 'Remove Sam Rivera' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(removeAttendee).toHaveBeenCalledWith(sam);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the question open with the reason when someone could not be taken off', async () => {
    const failure = "Sam Rivera couldn't be taken off the list.";
    vi.mocked(listAttendance).mockResolvedValue([attendee('Sam', 'Rivera', 2)]);
    vi.mocked(removeAttendee).mockRejectedValue(new UnavailableError(failure));
    renderApp(AT_CHECKIN);

    await userEvent.click(within(await table()).getByRole('button', { name: 'Remove Sam Rivera' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(failure);
  });

  it('leads to importing people from a CSV file', async () => {
    renderApp(AT_CHECKIN);
    await table();

    expect(within(await doorList()).getByRole('link', { name: 'Import CSV' })).toHaveAttribute(
      'href',
      `/events/${GAME_NIGHT.id}/attendance/import`,
    );
  });

  it('exports the list as a CSV file', async () => {
    renderApp(AT_CHECKIN);
    await table();
    await userEvent.click(within(await doorList()).getAllByRole('button', { name: 'Export CSV' })[0]!);

    expect(downloadFile).toHaveBeenCalledWith(
      expect.objectContaining({ name: `lcs-attendance-${clubToday()}.csv`, text: expect.stringContaining('Rivera') }),
    );
  });

  it('says when no one has checked in yet', async () => {
    vi.mocked(listAttendance).mockResolvedValue([]);
    renderApp(AT_CHECKIN);

    expect(await within(await doorList()).findByText(/No one has checked in yet/)).toBeInTheDocument();
  });

  it('offers to try again when the list could not be loaded', async () => {
    vi.mocked(listAttendance).mockRejectedValueOnce(new UnavailableError("The door list couldn't be loaded."));
    renderApp(AT_CHECKIN);
    const failure = await within(await doorList()).findByRole('alert');

    expect(failure).toHaveTextContent("The door list couldn't be loaded.");
    await userEvent.click(within(failure).getByRole('button', { name: 'Try again' }));
    expect(await table()).toBeInTheDocument();
  });
});
