import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearBoard, getBoard, undoRecentStrokes, watchBoard } from '../../src/lib/data/doodles';
import { getHomeSettings, setDrawingOn, setRoomPoster, setStickyLines } from '../../src/lib/data/home-settings';
import { cropPhoto } from '../../src/lib/ui/crop-image';
import { closePoll, listPolls, startPoll, watchPolls } from '../../src/lib/data/polls';
import { UnavailableError } from '../../src/lib/server/errors';
import { clubEndOfDay } from '../../src/lib/time/dates';
import type { Board, Stroke } from '../../src/types/doodle';
import type { HomeSettings } from '../../src/types/home-settings';
import type { Poll } from '../../src/types/poll';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/polls');
vi.mock('../../src/lib/data/home-settings');
vi.mock('../../src/lib/data/doodles');
// The test browser can't draw on a canvas or measure an image, so the crop's export is faked, and the cropper is a
// stand-in that reports a fixed 4:5 area when its button is pressed (written out here, as a mock can't use the
// test file's constants; it matches `POSTER_AREA`).
vi.mock('../../src/lib/ui/crop-image');
vi.mock('react-easy-crop', async () => {
  const { createElement } = await import('react');
  return {
    default: ({ onCropComplete }: { onCropComplete: (area: unknown, pixels: unknown) => void }) =>
      createElement(
        'button',
        { type: 'button', onClick: () => onCropComplete({}, { x: 0, y: 40, width: 400, height: 500 }) },
        'Pick this part',
      ),
  };
});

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
const boardCard = () => screen.findByRole('region', { name: 'Doodle board' }, FIRST_RENDER);
const stickyCard = () => screen.findByRole('region', { name: 'Sticky note' }, FIRST_RENDER);
const posterCard = () => screen.findByRole('region', { name: 'Room poster' }, FIRST_RENDER);

const SETTINGS: HomeSettings = {
  drawingOn: true,
  stickyLines: ['Go to Game Night', 'Update my resume', 'Create connections'],
  roomPosterPath: null,
  roomPosterUrl: null,
};
const BOARD: Board = {
  strokes: [
    { id: 1, tool: 'brush', color: 'pink', size: 6, points: [100, 800, 400, 700, 700, 800] },
    { id: 2, tool: 'circle', color: 'sky', size: 3, points: [700, 100, 900, 600] },
  ],
  total: 412,
};

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(listPolls).mockResolvedValue([WORKSHOP, STUDY_SPOT]);
  vi.mocked(watchPolls).mockReturnValue(() => {});
  vi.mocked(startPoll).mockResolvedValue(crypto.randomUUID());
  vi.mocked(closePoll).mockResolvedValue();
  vi.mocked(getHomeSettings).mockResolvedValue(SETTINGS);
  vi.mocked(setDrawingOn).mockResolvedValue();
  vi.mocked(setStickyLines).mockResolvedValue();
  vi.mocked(setRoomPoster).mockResolvedValue();
  vi.mocked(getBoard).mockResolvedValue(BOARD);
  vi.mocked(watchBoard).mockReturnValue(() => {});
  vi.mocked(undoRecentStrokes).mockResolvedValue(12);
  vi.mocked(clearBoard).mockResolvedValue(412);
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

  it('opens one live feed per channel, as Supabase refuses a second while the first is open', async () => {
    // Behaves like the real client: a channel name already in use hands back the subscribed channel, and adding
    // to it throws.
    const open = new Set<string>();
    const feed = (name: string) => () => {
      if (open.has(name)) throw new Error(`cannot add callbacks for ${name} after subscribe()`);
      open.add(name);
      return () => void open.delete(name);
    };
    vi.mocked(watchPolls).mockImplementation(feed('home-polls'));
    vi.mocked(watchBoard).mockImplementation(feed('home-board'));
    renderApp('/home');

    expect(await pollCard()).toBeInTheDocument();
    expect(await boardCard()).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Past polls' })).toBeInTheDocument();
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

  it('says the polls could not load, and tries again, while the other cards still work', async () => {
    vi.mocked(listPolls).mockRejectedValueOnce(new UnavailableError("The polls couldn't be loaded."));
    const user = userEvent.setup();
    renderApp('/home');

    const failed = await screen.findByRole('alert', { name: 'Poll' }, FIRST_RENDER);
    expect(failed).toHaveTextContent("The polls couldn't be loaded.");
    expect(await boardCard()).toBeInTheDocument();
    await user.click(within(failed).getByRole('button', { name: 'Try again' }));
    expect(await pollCard()).toBeInTheDocument();
  });
});

describe('Doodle board', () => {
  it('shows the board, how many strokes are on it, and that drawing is on', async () => {
    renderApp('/home');

    const card = await boardCard();
    expect(within(card).getByRole('img', { name: 'The board, with 412 strokes' })).toBeInTheDocument();
    expect(card).toHaveTextContent('412 strokes on the board');
    expect(within(card).getByRole('switch', { name: 'Let visitors draw' })).toBeChecked();
  });

  it('turns drawing off', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    await user.click(within(await boardCard()).getByRole('switch', { name: 'Let visitors draw' }));
    expect(setDrawingOn).toHaveBeenCalledWith(false);
  });

  it('says what changes while drawing is off', async () => {
    vi.mocked(getHomeSettings).mockResolvedValue({ ...SETTINGS, drawingOn: false });
    renderApp('/home');

    expect(await boardCard()).toHaveTextContent('Drawing is off: the home page hides the Paint window.');
  });

  it('adds a stroke to the board as soon as someone draws it, without reading the board again', async () => {
    let drawn: (stroke: Stroke) => void = () => {};
    vi.mocked(watchBoard).mockImplementation((listener) => {
      drawn = listener.onDrawn;
      return () => {};
    });
    renderApp('/home');
    const card = await boardCard();

    drawn({ id: 3, tool: 'line', color: 'yellow', size: 4, points: [0, 0, 1000, 1000] });

    expect(await within(card).findByRole('img', { name: 'The board, with 413 strokes' })).toBeInTheDocument();
    expect(getBoard).toHaveBeenCalledTimes(1);
  });

  it('undoes the last 10 minutes and says how many came off', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    const card = await boardCard();
    await user.click(within(card).getByRole('button', { name: 'Undo the last 10 minutes' }));

    expect(await within(card).findByText('Took 12 strokes off the board.')).toBeInTheDocument();
  });

  it('says when there was nothing to undo, and when undoing failed', async () => {
    vi.mocked(undoRecentStrokes)
      .mockResolvedValueOnce(0)
      .mockRejectedValueOnce(new UnavailableError("The last 10 minutes couldn't be undone."));
    const user = userEvent.setup();
    renderApp('/home');

    const card = await boardCard();
    await user.click(within(card).getByRole('button', { name: 'Undo the last 10 minutes' }));
    expect(await within(card).findByText('Nothing was drawn in the last 10 minutes.')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Undo the last 10 minutes' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent("The last 10 minutes couldn't be undone.");
  });

  it('clears the board after asking', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    await user.click(within(await boardCard()).getByRole('button', { name: 'Clear the board' }));
    const dialog = screen.getByRole('dialog', { name: 'Clear the board?' });
    expect(dialog).toHaveTextContent("All 412 strokes come off every visitor's screen.");
    await user.click(within(dialog).getByRole('button', { name: 'Clear the board' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(clearBoard).toHaveBeenCalled();
  });

  it('says the board could not load', async () => {
    vi.mocked(getBoard).mockRejectedValue(new UnavailableError("The board couldn't be loaded."));
    renderApp('/home');

    expect(await screen.findByRole('alert', { name: 'Doodle board' }, FIRST_RENDER)).toHaveTextContent(
      "The board couldn't be loaded.",
    );
  });
});

describe('Sticky note', () => {
  it('shows the saved lines on the note, and saves a changed line when you leave it', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    const card = await stickyCard();
    expect(within(card).getByRole('figure', { name: 'Preview of the note' })).toHaveTextContent(
      'to doGo to Game NightUpdate my resumeCreate connections',
    );
    const line2 = within(card).getByLabelText('Line 2');
    await user.clear(line2);
    await user.type(line2, '  Apply to Shopify ');
    await user.tab();

    expect(setStickyLines).toHaveBeenCalledWith(['Go to Game Night', 'Apply to Shopify', 'Create connections']);
    expect(await within(card).findByText('Saved on the note.')).toBeInTheDocument();
  });

  it('saves nothing when nothing changed, and leaves empty lines off the note', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    const card = await stickyCard();
    await user.click(within(card).getByLabelText('Line 1'));
    await user.tab();
    expect(setStickyLines).not.toHaveBeenCalled();

    await user.clear(within(card).getByLabelText('Line 1'));
    await user.tab();
    expect(setStickyLines).toHaveBeenCalledWith(['Update my resume', 'Create connections']);
  });

  it('keeps each line short enough to fit on the note', async () => {
    renderApp('/home');

    expect(within(await stickyCard()).getByLabelText('Line 3')).toHaveAttribute('maxLength', '28');
  });

  it('says why a line could not be saved', async () => {
    vi.mocked(setStickyLines).mockRejectedValue(new UnavailableError("The sticky note couldn't be saved."));
    const user = userEvent.setup();
    renderApp('/home');

    const card = await stickyCard();
    await user.type(within(card).getByLabelText('Line 3'), '!');
    await user.tab();

    expect(await within(card).findByRole('alert')).toHaveTextContent(
      "The sticky note couldn't be saved. Leave a field again to retry.",
    );
  });
});

describe('Room poster', () => {
  const POSTER_FILE = new File(['x'], 'hack-to-the-future.png', { type: 'image/png' });
  const POSTER_AREA = { x: 0, y: 40, width: 400, height: 500 };
  const CROPPED = { file: new File(['y'], 'hack-to-the-future.jpg', { type: 'image/jpeg' }), extension: 'jpg' };

  /** Chooses the poster file and returns the crop dialog it opens. */
  async function choosePoster(user: ReturnType<typeof userEvent.setup>) {
    const card = await posterCard();
    await user.upload(within(card).getByLabelText(/Choose a picture/), POSTER_FILE);
    return { card, dialog: await screen.findByRole('dialog', { name: 'Crop the poster' }) };
  }

  async function cropAndKeep(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
    await user.click(await within(dialog).findByRole('button', { name: 'Pick this part' }));
    await user.click(within(dialog).getByRole('button', { name: 'Use this poster' }));
  }

  beforeEach(() => {
    vi.mocked(cropPhoto).mockResolvedValue(CROPPED);
  });

  it('says the site shows its own poster when none is chosen, and puts a chosen one up once cropped to 4:5', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    expect(await posterCard()).toHaveTextContent('None chosen, so the site shows its own.');
    const { dialog } = await choosePoster(user);
    await cropAndKeep(user, dialog);

    expect(cropPhoto).toHaveBeenCalledWith({ file: POSTER_FILE, extension: 'png' }, POSTER_AREA, 'poster');
    await waitFor(() => expect(setRoomPoster).toHaveBeenCalledWith(CROPPED, null));
  });

  it('puts nothing up when the crop is cancelled', async () => {
    const user = userEvent.setup();
    renderApp('/home');

    const { dialog } = await choosePoster(user);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cropPhoto).not.toHaveBeenCalled();
    expect(setRoomPoster).not.toHaveBeenCalled();
  });

  it("says so when the poster can't be cropped", async () => {
    vi.mocked(cropPhoto).mockRejectedValue(new Error('no canvas'));
    const user = userEvent.setup();
    renderApp('/home');

    const { card, dialog } = await choosePoster(user);
    await cropAndKeep(user, dialog);

    expect(await within(card).findByLabelText(/Choose a picture/)).toHaveAccessibleDescription(/couldn't be cropped/);
    expect(setRoomPoster).not.toHaveBeenCalled();
  });

  it('puts the default back', async () => {
    vi.mocked(getHomeSettings).mockResolvedValue({
      ...SETTINGS,
      roomPosterPath: 'room-poster/abc.png',
      roomPosterUrl: 'https://lcs.supabase.co/storage/v1/object/public/site-media/room-poster/abc.png',
    });
    const user = userEvent.setup();
    renderApp('/home');

    const card = await posterCard();
    expect(card).toHaveTextContent('This one is up now.');
    await user.click(within(card).getByRole('button', { name: 'Use the default' }));

    expect(setRoomPoster).toHaveBeenCalledWith(null, 'room-poster/abc.png');
  });

  it('says why a poster could not be put up', async () => {
    vi.mocked(setRoomPoster).mockRejectedValue(new UnavailableError("The poster couldn't be saved."));
    const user = userEvent.setup();
    renderApp('/home');

    const { card, dialog } = await choosePoster(user);
    await cropAndKeep(user, dialog);

    expect(await within(card).findByRole('alert')).toHaveTextContent("The poster couldn't be saved.");
  });
});
