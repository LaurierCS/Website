import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { closePoll, listPolls, startPoll, watchPolls } from '../../src/lib/data/polls';
import { UnavailableError } from '../../src/lib/server/errors';
import { clubEndOfDay } from '../../src/lib/time/dates';
import type { Poll } from '../../src/types/poll';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/polls');

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000);
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

const poll = (question: string, votes: readonly number[], more: Partial<Poll> = {}): Poll => ({
  id: crypto.randomUUID(),
  question,
  closesAt: daysFromNow(7).toISOString(),
  closedAt: null,
  createdAt: daysFromNow(-1).toISOString(),
  open: false,
  options: votes.map((count, index) => ({
    id: crypto.randomUUID(),
    position: index + 1,
    label: ['Git, the basics', 'Resume review', 'Intro to React'][index] ?? 'Other',
    votes: count,
  })),
  ...more,
});

const WORKSHOP = poll('What should the next workshop be?', [54, 40, 35], { open: true });
const STUDY_SPOT = poll('Best study spot on campus?', [120, 92], { closedAt: daysFromNow(-10).toISOString() });

// The page loads lazily, so its first render can take longer than a find's usual second on a busy run.
const FIRST_RENDER = { timeout: 3000 };
const pollCard = () => screen.findByRole('region', { name: 'Poll' }, FIRST_RENDER);

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(listPolls).mockResolvedValue([WORKSHOP, STUDY_SPOT]);
  vi.mocked(watchPolls).mockReturnValue(() => {});
  vi.mocked(startPoll).mockResolvedValue(crypto.randomUUID());
  vi.mocked(closePoll).mockResolvedValue();
});

describe('Home page', () => {
  it('is a tab in the header, open while the page is shown', async () => {
    renderApp('/home');

    const sections = await screen.findByRole('navigation', { name: 'Sections' }, FIRST_RENDER);
    expect(within(sections).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows the open poll with its live results, and the past polls with how they ended', async () => {
    renderApp('/home');

    const card = await pollCard();
    expect(within(card).getByRole('status')).toHaveTextContent(/^Open · closes /);
    expect(within(card).getByRole('heading', { name: WORKSHOP.question })).toBeInTheDocument();
    const results = within(within(card).getByRole('list', { name: 'Results' })).getAllByRole('listitem');
    expect(results.map((row) => row.textContent)).toEqual([
      'Git, the basics54 votes · 42%',
      'Resume review40 votes · 31%',
      'Intro to React35 votes · 27%',
    ]);
    expect(card).toHaveTextContent('129 votes so far. Each device votes once.');

    const past = screen.getByRole('region', { name: 'Past polls' });
    expect(past).toHaveTextContent('Best study spot on campus?');
    expect(past).toHaveTextContent('Won: Git, the basics');
    expect(past).toHaveTextContent('212 votes · Closed');
    expect(watchPolls).toHaveBeenCalled();
  });

  it('says when no poll is open, and offers only a new one', async () => {
    vi.mocked(listPolls).mockResolvedValue([STUDY_SPOT]);
    renderApp('/home');

    const card = await pollCard();
    expect(within(card).getByRole('status')).toHaveTextContent('No poll open');
    expect(card).toHaveTextContent('the home page shows the terminal');
    expect(within(card).queryByRole('button', { name: 'Close poll now' })).not.toBeInTheDocument();
  });

  it('says so when there are no past polls yet', async () => {
    vi.mocked(listPolls).mockResolvedValue([]);
    renderApp('/home');

    await pollCard();
    expect(screen.getByRole('region', { name: 'Past polls' })).toHaveTextContent('Polls show up here once they close.');
  });

  it('starts a poll with up to four options, closing at the end of the chosen day', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    await user.click(within(await pollCard()).getByRole('button', { name: 'New poll' }));
    const sheet = screen.getByRole('dialog', { name: 'New poll' });
    expect(sheet).toHaveTextContent(`Starting it closes "${WORKSHOP.question}"`);

    await user.type(within(sheet).getByLabelText('Question'), 'Which language next?');
    await user.type(within(sheet).getByLabelText('Option 1'), 'Python');
    await user.type(within(sheet).getByLabelText('Option 2'), 'Rust');
    await user.click(within(sheet).getByRole('button', { name: 'Add an option' }));
    await user.type(within(sheet).getByLabelText('Option 3'), 'Go');
    await user.click(within(sheet).getByRole('button', { name: 'Add an option' }));
    expect(within(sheet).queryByRole('button', { name: 'Add an option' })).not.toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Remove option 4' }));
    const closesOn = isoDay(daysFromNow(10));
    await user.type(within(sheet).getByLabelText('Closes'), closesOn);
    await user.click(within(sheet).getByRole('button', { name: 'Start poll' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'New poll' })).not.toBeInTheDocument());
    expect(startPoll).toHaveBeenCalledWith({
      question: 'Which language next?',
      options: ['Python', 'Rust', 'Go'],
      closesAt: clubEndOfDay(closesOn),
    });
  });

  it('says what is missing instead of starting an incomplete poll', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    await user.click(within(await pollCard()).getByRole('button', { name: 'New poll' }));
    const sheet = screen.getByRole('dialog', { name: 'New poll' });
    await user.click(within(sheet).getByRole('button', { name: 'Start poll' }));

    expect(await within(sheet).findByText('Ask a question.')).toBeInTheDocument();
    expect(within(sheet).getByText('Pick the day it closes.')).toBeInTheDocument();
    expect(startPoll).not.toHaveBeenCalled();
  });

  it('keeps the sheet open and says why when the poll cannot be started', async () => {
    vi.mocked(startPoll).mockRejectedValue(new UnavailableError("The poll couldn't be started."));
    const user = userEvent.setup();
    renderApp('/home');

    await user.click(within(await pollCard()).getByRole('button', { name: 'New poll' }));
    const sheet = screen.getByRole('dialog', { name: 'New poll' });
    await user.type(within(sheet).getByLabelText('Question'), 'Pizza or tacos?');
    await user.type(within(sheet).getByLabelText('Option 1'), 'Pizza');
    await user.type(within(sheet).getByLabelText('Option 2'), 'Tacos');
    await user.type(within(sheet).getByLabelText('Closes'), isoDay(daysFromNow(3)));
    await user.click(within(sheet).getByRole('button', { name: 'Start poll' }));

    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      "The poll couldn't be started. Nothing was changed.",
    );
  });

  it('closes the open poll after asking', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    await user.click(within(await pollCard()).getByRole('button', { name: 'Close poll now' }));
    const dialog = screen.getByRole('dialog', { name: `Close "${WORKSHOP.question}"?` });
    await user.click(within(dialog).getByRole('button', { name: 'Close poll' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(closePoll).toHaveBeenCalledWith(WORKSHOP.id);
  });

  it('keeps asking and says why when the poll cannot be closed', async () => {
    vi.mocked(closePoll).mockRejectedValue(new UnavailableError("The poll couldn't be closed."));
    const user = userEvent.setup();
    renderApp('/home');

    await user.click(within(await pollCard()).getByRole('button', { name: 'Close poll now' }));
    const dialog = screen.getByRole('dialog', { name: `Close "${WORKSHOP.question}"?` });
    await user.click(within(dialog).getByRole('button', { name: 'Close poll' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent("The poll couldn't be closed. Try again");
  });

  it('reads the polls again when a vote comes in', async () => {
    let onChange = () => {};
    vi.mocked(watchPolls).mockImplementation((listener) => {
      onChange = listener;
      return () => {};
    });
    renderApp('/home');
    const card = await pollCard();

    vi.mocked(listPolls).mockResolvedValue([
      { ...WORKSHOP, options: WORKSHOP.options.map((option, index) => ({ ...option, votes: index === 0 ? 55 : option.votes })) },
      STUDY_SPOT,
    ]);
    onChange();

    await waitFor(() => expect(card).toHaveTextContent('130 votes so far.'));
  });

  it('says the polls could not load, and tries again', async () => {
    vi.mocked(listPolls).mockRejectedValueOnce(new UnavailableError("The polls couldn't be loaded."));
    const user = userEvent.setup();
    renderApp('/home');

    expect(await screen.findByText("The polls didn't load", {}, FIRST_RENDER)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await pollCard()).toBeInTheDocument();
  });
});
