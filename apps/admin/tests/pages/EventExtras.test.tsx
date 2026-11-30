import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listBuildings } from '../../src/lib/data/buildings';
import { listCompanies } from '../../src/lib/data/companies';
import { addLinkDocument, listDocuments } from '../../src/lib/data/event-documents';
import { listPartners, savePartners } from '../../src/lib/data/event-partners';
import { listRelated, saveRelated } from '../../src/lib/data/event-related';
import { listTopics, saveTopics } from '../../src/lib/data/event-topics';
import { listHosts, saveHosts } from '../../src/lib/data/event-hosts';
import { listGuests } from '../../src/lib/data/guests';
import { listTeam } from '../../src/lib/data/team';
import { getEvent, listEvents } from '../../src/lib/data/events';
import { UnavailableError } from '../../src/lib/server/errors';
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
vi.mock('../../src/lib/data/guests');
vi.mock('../../src/lib/data/team');

const FINAL_REVIEW = sampleEvent({ id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e', title: 'CP312 Final Review', date: '2026-12-05', category: 'review' });
const MIDTERM_REVIEW = sampleEvent({ id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f', title: 'CP312 Midterm Review', date: '2026-10-15', category: 'review' });
const LWICS = { id: '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b', name: 'LWICS', colour: '#ff9fc4', logoPath: null, logoUrl: null, cardLogoPath: null, cardLogoUrl: null };
const TOPIC_ID = '3e9c2f5a-0d7b-4a8e-9f6c-1d2e3f4a5b6c';
const GUEST = { id: '4f0d3a6e-1e8c-4f9d-8a7e-2b3c4d5e6f70', name: 'Grace Hopper', title: 'Engineer', companyId: LWICS.id, picturePath: null, pictureUrl: null, linkUrl: null };
const MEMBER = { id: '5a1e4b7f-2f9d-4a0e-9b8f-3c4d5e6f7a81', name: 'Ada Lovelace', role: 'President', department: 'Engineering' as const, isPublic: false, photoPath: null, pictureUrl: null, githubUrl: null, linkedinUrl: null };

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(getEvent).mockResolvedValue(FINAL_REVIEW);
  vi.mocked(listEvents).mockResolvedValue([FINAL_REVIEW, MIDTERM_REVIEW]);
  vi.mocked(listBuildings).mockResolvedValue([]);
  vi.mocked(listTopics).mockResolvedValue([]);
  vi.mocked(listPartners).mockResolvedValue([]);
  vi.mocked(listCompanies).mockResolvedValue([LWICS]);
  vi.mocked(listDocuments).mockResolvedValue([]);
  vi.mocked(listRelated).mockResolvedValue([]);
  vi.mocked(saveTopics).mockResolvedValue();
  vi.mocked(savePartners).mockResolvedValue();
  vi.mocked(saveRelated).mockResolvedValue();
  vi.mocked(addLinkDocument).mockResolvedValue();
  vi.mocked(listHosts).mockResolvedValue([]);
  vi.mocked(saveHosts).mockResolvedValue();
  vi.mocked(listGuests).mockResolvedValue([GUEST]);
  vi.mocked(listTeam).mockResolvedValue([MEMBER]);
});

/** One of the panels under the form, once its list has loaded. */
async function panel(name: string) {
  const section = await screen.findByRole('region', { name });
  await within(section).findByRole('button', { name: /^Save|Add resource/ });
  return within(section);
}

describe("what they'll cover", () => {
  it('adds a topic with an icon picked by search, and saves the list', async () => {
    vi.mocked(listTopics).mockResolvedValue([{ id: TOPIC_ID, eventId: FINAL_REVIEW.id, text: 'Past exam walkthrough', icon: null, sortOrder: 0 }]);
    renderApp(`/events/${FINAL_REVIEW.id}`);

    const topics = await panel("What they'll cover");
    await userEvent.click(topics.getByRole('button', { name: 'Add a topic' }));
    await userEvent.type(topics.getByLabelText('Topic 2'), 'Study tips');
    await userEvent.click(topics.getByRole('button', { name: 'Change the icon of topic 2' }));
    await userEvent.type(screen.getByLabelText('Search icons'), 'rocket');
    await userEvent.click(screen.getByRole('button', { name: 'rocket' }));
    await userEvent.click(topics.getByRole('button', { name: 'Move topic 2 up' }));
    await userEvent.click(topics.getByRole('button', { name: 'Save topics' }));

    expect(saveTopics).toHaveBeenCalledWith(FINAL_REVIEW.id, [
      { id: null, text: 'Study tips', icon: 'rocket' },
      { id: TOPIC_ID, text: 'Past exam walkthrough', icon: null },
    ]);
    expect(await topics.findByText('Saved.')).toBeInTheDocument();
  });

  it("won't save a topic with no words", async () => {
    renderApp(`/events/${FINAL_REVIEW.id}`);

    const topics = await panel("What they'll cover");
    await userEvent.click(topics.getByRole('button', { name: 'Add a topic' }));
    await userEvent.click(topics.getByRole('button', { name: 'Save topics' }));

    expect(topics.getByText('Write what the topic is.')).toBeInTheDocument();
    expect(saveTopics).not.toHaveBeenCalled();
  });

  it('says the topics could not be loaded instead of showing none', async () => {
    vi.mocked(listTopics).mockRejectedValue(new UnavailableError("The event's topics could not be loaded."));
    renderApp(`/events/${FINAL_REVIEW.id}`);

    const topics = within(await screen.findByRole('region', { name: "What they'll cover" }));
    expect(await topics.findByRole('alert')).toHaveTextContent("The event's topics could not be loaded.");
    expect(topics.queryByText(/No topics yet/)).not.toBeInTheDocument();
  });
});

describe('in collaboration with', () => {
  it('adds a partner from Companies and saves the list', async () => {
    renderApp(`/events/${FINAL_REVIEW.id}`);

    const partners = await panel('In collaboration with');
    const option = await partners.findByRole('option', { name: 'LWICS' });
    await userEvent.selectOptions(partners.getByLabelText('Add a partner'), option);
    expect(partners.getByRole('button', { name: 'Remove LWICS' })).toBeInTheDocument();
    await userEvent.click(partners.getByRole('button', { name: 'Save partners' }));

    expect(savePartners).toHaveBeenCalledWith(FINAL_REVIEW.id, [LWICS.id]);
  });
});

describe('speakers and hosts', () => {
  it('searches guests and team members, adds them in order, and saves them', async () => {
    vi.mocked(listHosts).mockResolvedValue([]);
    renderApp(`/events/${FINAL_REVIEW.id}`);
    const hosts = await panel('Speakers and hosts');
    expect(hosts.getAllByText('Start typing to search.')).toHaveLength(2);

    const search = hosts.getByLabelText('Add a speaker or host');
    await userEvent.type(search, 'grace');
    await userEvent.click(await hosts.findByRole('button', { name: 'Grace Hopper' }));
    expect(hosts.getByText('LWICS')).toBeInTheDocument();
    await userEvent.type(search, 'ada');
    await userEvent.click(await hosts.findByRole('button', { name: 'Ada Lovelace' }));
    expect(hosts.getByText(/hidden from the site/)).toBeInTheDocument();
    await userEvent.click(hosts.getByRole('button', { name: 'Save speakers and hosts' }));

    expect(saveHosts).toHaveBeenCalledWith(FINAL_REVIEW.id, [{ kind: 'guest', guestId: GUEST.id }, { kind: 'team', teamId: MEMBER.id }]);
  });

  it('shows loading, failed and empty guest choices', async () => {
    vi.mocked(listHosts).mockResolvedValue([]);
    vi.mocked(listGuests).mockReturnValue(new Promise(() => {}));
    renderApp(`/events/${FINAL_REVIEW.id}`);
    const hosts = await panel('Speakers and hosts');
    await userEvent.type(hosts.getByLabelText('Add a speaker or host'), 'grace');
    expect(await hosts.findByText('Loading guests…')).toBeInTheDocument();
  });

  it('shows a failed message when guests cannot be loaded', async () => {
    vi.mocked(listHosts).mockResolvedValue([]);
    vi.mocked(listGuests).mockRejectedValue(new UnavailableError('Guests could not be loaded.'));
    renderApp(`/events/${FINAL_REVIEW.id}`);
    const hosts = await panel('Speakers and hosts');
    await userEvent.type(hosts.getByLabelText('Add a speaker or host'), 'grace');
    expect(await hosts.findByText("Guests couldn't be loaded.")).toBeInTheDocument();
  });

  it('shows when there are no matching guests', async () => {
    vi.mocked(listHosts).mockResolvedValue([]);
    vi.mocked(listGuests).mockResolvedValue([]);
    renderApp(`/events/${FINAL_REVIEW.id}`);
    const hosts = await panel('Speakers and hosts');
    await userEvent.type(hosts.getByLabelText('Add a speaker or host'), 'grace');
    expect(await hosts.findByText('No guests found.')).toBeInTheDocument();
  });

  it('saves a reordered guest host', async () => {
    vi.mocked(listHosts).mockResolvedValue([{ id: '6b2f5c8a-3d1e-4f0a-9b7c-2d3e4f5a6b7c', eventId: FINAL_REVIEW.id, sortOrder: 0, kind: 'team', personId: MEMBER.id, name: MEMBER.name, subtitle: MEMBER.role, pictureUrl: null, company: null, isPublic: false }, { id: '7c3e6d9b-4f2a-4b1c-8d9e-3f4a5b6c7d8e', eventId: FINAL_REVIEW.id, sortOrder: 1, kind: 'guest', personId: GUEST.id, name: GUEST.name, subtitle: GUEST.title, pictureUrl: null, company: { name: LWICS.name, colour: LWICS.colour, logoUrl: null }, isPublic: true }]);
    renderApp(`/events/${FINAL_REVIEW.id}`);
    const hosts = await panel('Speakers and hosts');
    await userEvent.click(hosts.getByRole('button', { name: 'Move Grace Hopper up' }));
    expect(hosts.getByText(/hidden from the site/)).toBeInTheDocument();
    await userEvent.click(hosts.getByRole('button', { name: 'Remove Ada Lovelace' }));
    await userEvent.click(hosts.getByRole('button', { name: 'Save speakers and hosts' }));
    expect(saveHosts).toHaveBeenCalledWith(FINAL_REVIEW.id, [{ kind: 'guest', guestId: GUEST.id }]);
  });
});

describe('resources', () => {
  it('adds a link with its kind', async () => {
    renderApp(`/events/${FINAL_REVIEW.id}`);

    const resources = await panel('Resources');
    await userEvent.type(resources.getByLabelText('Resource name'), 'Practice final');
    await userEvent.selectOptions(resources.getByLabelText('Kind'), 'Practice exam');
    await userEvent.type(resources.getByLabelText('Link'), 'https://drive.google.com/file/abc');
    await userEvent.click(resources.getByRole('button', { name: 'Add resource' }));

    expect(addLinkDocument).toHaveBeenCalledWith(FINAL_REVIEW.id, { title: 'Practice final', kind: 'practice_exam' }, 'https://drive.google.com/file/abc');
  });

  it("refuses a file that isn't a PDF or a deck", async () => {
    renderApp(`/events/${FINAL_REVIEW.id}`);

    const resources = await panel('Resources');
    await userEvent.click(resources.getByRole('radio', { name: 'A file' }));
    await userEvent.upload(resources.getByLabelText('File'), new File(['x'], 'notes.zip', { type: 'application/zip' }), { applyAccept: false });

    expect(resources.getByLabelText('File')).toHaveAccessibleDescription(/isn't a PDF or a PowerPoint deck/);
  });
});

describe('last time', () => {
  it('links the event to an earlier one', async () => {
    renderApp(`/events/${FINAL_REVIEW.id}`);

    const lastTime = await panel('Last time');
    const option = await lastTime.findByRole('option', { name: 'CP312 Midterm Review · Oct 15, 2026' });
    await userEvent.selectOptions(lastTime.getByLabelText('Follows on from'), option);
    await userEvent.click(lastTime.getByRole('button', { name: 'Save last time' }));

    expect(saveRelated).toHaveBeenCalledWith(FINAL_REVIEW.id, [MIDTERM_REVIEW.id]);
  });
});
