import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listBuildings } from '../../src/lib/data/buildings';
import { getEventCheckin } from '../../src/lib/data/checkin';
import { listCompanies } from '../../src/lib/data/companies';
import { addLinkDocument, listDocuments } from '../../src/lib/data/event-documents';
import { listHosts } from '../../src/lib/data/event-hosts';
import { listPartners, savePartners } from '../../src/lib/data/event-partners';
import { listRelated, saveRelated } from '../../src/lib/data/event-related';
import { listTopics, saveTopics } from '../../src/lib/data/event-topics';
import { getEvent, listEvents } from '../../src/lib/data/events';
import { UnavailableError } from '../../src/lib/server/errors';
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

const FINAL_REVIEW = sampleEvent({ id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e', title: 'CP312 Final Review', date: '2026-12-05', category: 'review' });
const MIDTERM_REVIEW = sampleEvent({ id: '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f', title: 'CP312 Midterm Review', date: '2026-10-15', category: 'review' });
const LWICS = { id: '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b', name: 'LWICS', colour: '#ff9fc4', logoPath: null, logoUrl: null, cardLogoPath: null, cardLogoUrl: null, link: null };
const TOPIC_ID = '3e9c2f5a-0d7b-4a8e-9f6c-1d2e3f4a5b6c';

beforeEach(() => {
  vi.mocked(getEventCheckin).mockResolvedValue({ settings: NO_CHECKIN, window: null });
  mockAccess(SAM_ADMIN);
  vi.mocked(getEvent).mockResolvedValue(FINAL_REVIEW);
  vi.mocked(listEvents).mockResolvedValue([FINAL_REVIEW, MIDTERM_REVIEW]);
  vi.mocked(listBuildings).mockResolvedValue([]);
  vi.mocked(listTopics).mockResolvedValue([]);
  vi.mocked(listPartners).mockResolvedValue([]);
  vi.mocked(listCompanies).mockResolvedValue([LWICS]);
  vi.mocked(listDocuments).mockResolvedValue([]);
  vi.mocked(listRelated).mockResolvedValue([]);
  vi.mocked(listHosts).mockResolvedValue([]);
  vi.mocked(saveTopics).mockResolvedValue();
  vi.mocked(savePartners).mockResolvedValue();
  vi.mocked(saveRelated).mockResolvedValue();
  vi.mocked(addLinkDocument).mockResolvedValue();
});

/** One of the panels on the On the page tab, once its list has loaded. The first test pays for the lazy page's load. */
async function panel(name: string) {
  const section = await screen.findByRole('region', { name }, { timeout: 3000 });
  await within(section).findByRole('button', { name: /^Save|Add resource/ });
  return within(section);
}

describe("what's in store", () => {
  it('adds a topic with an icon picked by search, and saves the list', async () => {
    vi.mocked(listTopics).mockResolvedValue([{ id: TOPIC_ID, eventId: FINAL_REVIEW.id, text: 'Past exam walkthrough', icon: null, sortOrder: 0 }]);
    renderApp(`/events/${FINAL_REVIEW.id}?tab=page`);

    const topics = await panel("What's in store");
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
    renderApp(`/events/${FINAL_REVIEW.id}?tab=page`);

    const topics = await panel("What's in store");
    await userEvent.click(topics.getByRole('button', { name: 'Add a topic' }));
    await userEvent.click(topics.getByRole('button', { name: 'Save topics' }));

    expect(topics.getByText('Write what the topic is.')).toBeInTheDocument();
    expect(saveTopics).not.toHaveBeenCalled();
  });

  it('says the topics could not be loaded instead of showing none', async () => {
    vi.mocked(listTopics).mockRejectedValue(new UnavailableError("The event's topics could not be loaded."));
    renderApp(`/events/${FINAL_REVIEW.id}?tab=page`);

    const topics = within(await screen.findByRole('region', { name: "What's in store" }));
    expect(await topics.findByRole('alert')).toHaveTextContent("The event's topics could not be loaded.");
    expect(topics.queryByText(/No topics yet/)).not.toBeInTheDocument();
  });
});

describe('in collaboration with', () => {
  it('adds a partner from Companies and saves the list', async () => {
    renderApp(`/events/${FINAL_REVIEW.id}?tab=page`);

    const partners = await panel('In collaboration with');
    const option = await partners.findByRole('option', { name: 'LWICS' });
    await userEvent.selectOptions(partners.getByLabelText('Add a partner'), option);
    expect(partners.getByRole('button', { name: 'Remove LWICS' })).toBeInTheDocument();
    await userEvent.click(partners.getByRole('button', { name: 'Save partners' }));

    expect(savePartners).toHaveBeenCalledWith(FINAL_REVIEW.id, [LWICS.id]);
  });
});

describe('resources', () => {
  it('adds a link with its kind', async () => {
    renderApp(`/events/${FINAL_REVIEW.id}?tab=page`);

    const resources = await panel('Resources');
    await userEvent.type(resources.getByLabelText('Resource name'), 'Practice final');
    await userEvent.selectOptions(resources.getByLabelText('Kind'), 'Practice exam');
    await userEvent.type(resources.getByLabelText('Link'), 'https://drive.google.com/file/abc');
    await userEvent.click(resources.getByRole('button', { name: 'Add resource' }));

    expect(addLinkDocument).toHaveBeenCalledWith(FINAL_REVIEW.id, { title: 'Practice final', kind: 'practice_exam' }, 'https://drive.google.com/file/abc');
  });

  it("refuses a file that isn't a PDF or a deck", async () => {
    renderApp(`/events/${FINAL_REVIEW.id}?tab=page`);

    const resources = await panel('Resources');
    await userEvent.click(resources.getByRole('radio', { name: 'A file' }));
    await userEvent.upload(resources.getByLabelText('File'), new File(['x'], 'notes.zip', { type: 'application/zip' }), { applyAccept: false });

    expect(resources.getByLabelText('File')).toHaveAccessibleDescription(/isn't a PDF or a PowerPoint deck/);
  });
});

describe('last time', () => {
  it('links the event to an earlier one', async () => {
    renderApp(`/events/${FINAL_REVIEW.id}?tab=page`);

    const lastTime = await panel('Last time');
    const option = await lastTime.findByRole('option', { name: 'CP312 Midterm Review · Oct 15, 2026' });
    await userEvent.selectOptions(lastTime.getByLabelText('Follows on from'), option);
    await userEvent.click(lastTime.getByRole('button', { name: 'Save last time' }));

    expect(saveRelated).toHaveBeenCalledWith(FINAL_REVIEW.id, [MIDTERM_REVIEW.id]);
  });
});
