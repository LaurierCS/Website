import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listBuildings } from '../../src/lib/data/buildings';
import { getEventCheckin } from '../../src/lib/data/checkin';
import { listCompanies } from '../../src/lib/data/companies';
import { listDocuments } from '../../src/lib/data/event-documents';
import { listHosts, saveHosts } from '../../src/lib/data/event-hosts';
import { listPartners } from '../../src/lib/data/event-partners';
import { listRelated } from '../../src/lib/data/event-related';
import { listTopics } from '../../src/lib/data/event-topics';
import { getEvent, listEvents } from '../../src/lib/data/events';
import { listGuests } from '../../src/lib/data/guests';
import { listTeam } from '../../src/lib/data/team';
import { UnavailableError } from '../../src/lib/server/errors';
import type { EventHost } from '../../src/types/event-host';
import type { Guest } from '../../src/types/guest';
import type { TeamMember } from '../../src/types/team';
import { sampleEvent } from '../fixtures/events';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { NO_CHECKIN } from '../../src/types/attendance';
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
// The Check-in tab's dot reads the event's check-in on every tab.
vi.mock('../../src/lib/data/checkin');
vi.mock('../../src/lib/data/guests');
vi.mock('../../src/lib/data/team');

const MTP = sampleEvent({ id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e', title: 'Meet the Professionals', date: '2026-11-19', category: 'meet_the_pros' });

const ALEX_ID = '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f';
const MUBIN_ID = '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b';
const STEPHANIE_ID = '5a1e4b7f-2f9d-4a0e-9b8f-3c4d5e6f7a81';
const MICHELLE_ID = '3e9c2f5a-0d7b-4a8e-9f6c-1d2e3f4a5b6c';

const host = (kind: EventHost['kind'], personId: string, name: string, subtitle: string | null = null): EventHost => ({
  kind,
  personId,
  name,
  subtitle,
  pictureUrl: null,
  colour: null,
});

const ALEX = host('guest', ALEX_ID, 'Alex Astrum', 'Sr. Developer Relations Engineer · Google');
const MUBIN = host('guest', MUBIN_ID, 'Mubin Qureshi', 'Software Engineer · Rippling');

const guest = (id: string, name: string): Guest => ({ id, name, title: null, companyId: null, picturePath: null, pictureUrl: null, linkUrl: null });
const MICHELLE: TeamMember = {
  id: MICHELLE_ID,
  name: 'Michelle Chala',
  role: 'President',
  department: 'Admin',
  isPublic: true,
  photoPath: null,
  pictureUrl: null,
  githubUrl: null,
  linkedinUrl: null,
};

beforeEach(() => {
  vi.mocked(getEventCheckin).mockResolvedValue({ settings: NO_CHECKIN, window: null });
  mockAccess(SAM_ADMIN);
  vi.mocked(getEvent).mockResolvedValue(MTP);
  vi.mocked(listEvents).mockResolvedValue([MTP]);
  vi.mocked(listBuildings).mockResolvedValue([]);
  vi.mocked(listTopics).mockResolvedValue([]);
  vi.mocked(listPartners).mockResolvedValue([]);
  vi.mocked(listCompanies).mockResolvedValue([]);
  vi.mocked(listDocuments).mockResolvedValue([]);
  vi.mocked(listRelated).mockResolvedValue([]);
  vi.mocked(listHosts).mockResolvedValue([ALEX, MUBIN]);
  vi.mocked(listGuests).mockResolvedValue([guest(ALEX_ID, 'Alex Astrum'), guest(MUBIN_ID, 'Mubin Qureshi'), guest(STEPHANIE_ID, 'Stephanie Yee')]);
  vi.mocked(listTeam).mockResolvedValue([MICHELLE]);
  vi.mocked(saveHosts).mockResolvedValue();
});

/** The Speakers panel, opened from its tab, once the speakers have loaded. The first test pays for the lazy page's load. */
async function speakersPanel() {
  await userEvent.click(await screen.findByRole('tab', { name: /^Speakers/ }, { timeout: 3000 }));
  const panel = within(await screen.findByRole('region', { name: 'Speakers' }));
  await panel.findByRole('list', { name: 'Speakers, in order' });
  return panel;
}

/** The speakers' names, top to bottom; each row's first line is the name. */
const namesIn = (panel: ReturnType<typeof within>) =>
  within(panel.getByRole('list', { name: 'Speakers, in order' }))
    .getAllByRole('listitem')
    .map((row) => row.querySelector('p')?.textContent);

describe('the tabs on the edit page', () => {
  it('opens on Details, and Speakers shows how many the event has', async () => {
    renderApp(`/events/${MTP.id}`);

    expect(await screen.findByRole('tab', { name: 'Details' }, { timeout: 3000 })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('tab', { name: /^Speakers\s*2$/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Speakers' })).not.toBeInTheDocument();
  });

  it('moves between tabs with the arrow keys', async () => {
    renderApp(`/events/${MTP.id}`);

    const details = await screen.findByRole('tab', { name: 'Details' }, { timeout: 3000 });
    details.focus();
    await userEvent.keyboard('{ArrowRight}');

    const speakers = screen.getByRole('tab', { name: /^Speakers/ });
    expect(speakers).toHaveFocus();
    expect(speakers).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('region', { name: 'Speakers' })).toBeInTheDocument();
  });

  it("keeps what's been typed in Details while another tab is open", async () => {
    renderApp(`/events/${MTP.id}`);

    const title = await screen.findByLabelText('Title', {}, { timeout: 3000 });
    await userEvent.clear(title);
    await userEvent.type(title, 'MTP: Fall edition');
    await userEvent.click(screen.getByRole('tab', { name: /^Speakers/ }));
    await userEvent.click(screen.getByRole('tab', { name: 'Details' }));

    expect(screen.getByLabelText('Title')).toHaveValue('MTP: Fall edition');
  });
});

describe('the Speakers tab', () => {
  it('lists the speakers in the order the site shows them', async () => {
    renderApp(`/events/${MTP.id}`);

    const panel = await speakersPanel();
    expect(namesIn(panel)).toEqual(['Alex Astrum', 'Mubin Qureshi']);
    expect(panel.getByText('Sr. Developer Relations Engineer · Google')).toBeInTheDocument();
  });

  it('moves a speaker and saves the new order', async () => {
    renderApp(`/events/${MTP.id}`);

    const panel = await speakersPanel();
    await userEvent.click(panel.getByRole('button', { name: 'Move Mubin Qureshi up' }));
    await userEvent.click(panel.getByRole('button', { name: 'Save speakers' }));

    expect(saveHosts).toHaveBeenCalledWith(MTP.id, [
      { kind: 'guest', personId: MUBIN_ID },
      { kind: 'guest', personId: ALEX_ID },
    ]);
    expect(await panel.findByText('Saved.')).toBeInTheDocument();
  });

  it('takes a speaker off and saves the rest', async () => {
    renderApp(`/events/${MTP.id}`);

    const panel = await speakersPanel();
    await userEvent.click(panel.getByRole('button', { name: 'Remove Alex Astrum' }));
    await userEvent.click(panel.getByRole('button', { name: 'Save speakers' }));

    expect(saveHosts).toHaveBeenCalledWith(MTP.id, [{ kind: 'guest', personId: MUBIN_ID }]);
  });

  it('adds a guest and a team member by search, leaving out who is already on it', async () => {
    renderApp(`/events/${MTP.id}`);

    const panel = await speakersPanel();
    await userEvent.click(panel.getByRole('button', { name: 'Add a speaker' }));
    expect(await panel.findByRole('button', { name: 'Add Stephanie Yee' })).toBeInTheDocument();
    expect(panel.queryByRole('button', { name: 'Add Alex Astrum' })).not.toBeInTheDocument();

    await userEvent.click(panel.getByRole('button', { name: 'Add Stephanie Yee' }));
    await userEvent.type(panel.getByLabelText('Add a speaker'), 'chala');
    await userEvent.click(panel.getByRole('button', { name: 'Add Michelle Chala' }));
    await userEvent.click(panel.getByRole('button', { name: 'Done' }));
    await userEvent.click(panel.getByRole('button', { name: 'Save speakers' }));

    expect(saveHosts).toHaveBeenCalledWith(MTP.id, [
      { kind: 'guest', personId: ALEX_ID },
      { kind: 'guest', personId: MUBIN_ID },
      { kind: 'guest', personId: STEPHANIE_ID },
      { kind: 'team', personId: MICHELLE_ID },
    ]);
  });

  it("says once that team members aren't on the site's speaker cards yet, when one is on the event", async () => {
    vi.mocked(listHosts).mockResolvedValue([ALEX, host('team', MICHELLE_ID, 'Michelle Chala', 'President')]);
    renderApp(`/events/${MTP.id}`);

    const panel = await speakersPanel();
    expect(panel.getByText(/Team members are saved with the event but aren't on the site's speaker cards yet/)).toBeInTheDocument();
  });

  it('shows each group of the picker on its own: the team still loads when the guests fail', async () => {
    vi.mocked(listGuests).mockRejectedValue(new UnavailableError("The guests couldn't be loaded."));
    renderApp(`/events/${MTP.id}`);

    const panel = await speakersPanel();
    await userEvent.click(panel.getByRole('button', { name: 'Add a speaker' }));

    const guests = within(panel.getByRole('region', { name: 'Guests' }));
    expect(await guests.findByRole('alert')).toHaveTextContent("Guests couldn't be loaded.");
    expect(await panel.findByRole('button', { name: 'Add Michelle Chala' })).toBeInTheDocument();
  });

  it('says when the event has no speakers', async () => {
    vi.mocked(listHosts).mockResolvedValue([]);
    renderApp(`/events/${MTP.id}?tab=speakers`);

    const panel = within(await screen.findByRole('region', { name: 'Speakers' }, { timeout: 3000 }));
    expect(await panel.findByText('No speakers on this one.')).toBeInTheDocument();
  });

  it('says the speakers could not be loaded instead of showing none', async () => {
    vi.mocked(listHosts).mockRejectedValue(new UnavailableError("The event's speakers could not be loaded."));
    renderApp(`/events/${MTP.id}?tab=speakers`);

    const panel = within(await screen.findByRole('region', { name: 'Speakers' }, { timeout: 3000 }));
    expect(await panel.findByRole('alert')).toHaveTextContent("The event's speakers could not be loaded.");
    expect(panel.queryByText('No speakers on this one.')).not.toBeInTheDocument();
  });

  it('keeps the list and says why when saving fails', async () => {
    vi.mocked(saveHosts).mockRejectedValue(new UnavailableError("The event's speakers couldn't be saved."));
    renderApp(`/events/${MTP.id}`);

    const panel = await speakersPanel();
    await userEvent.click(panel.getByRole('button', { name: 'Remove Alex Astrum' }));
    await userEvent.click(panel.getByRole('button', { name: 'Save speakers' }));

    expect(await panel.findByText("The event's speakers couldn't be saved.")).toBeInTheDocument();
    expect(namesIn(panel)).toEqual(['Mubin Qureshi']);
  });
});
