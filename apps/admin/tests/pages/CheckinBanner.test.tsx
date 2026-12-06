import { screen, within } from '@testing-library/react';
import { listAttendance, watchAttendance } from '../../src/lib/data/attendance';
import { getCheckinEvent, getEventCheckin } from '../../src/lib/data/checkin';
import { listEvents } from '../../src/lib/data/events';
import type { Attendee, CheckinEvent } from '../../src/types/attendance';
import { sampleEvent } from '../fixtures/events';
import { mockAccess, SAM_ADMIN } from '../mocks/auth';
import { renderApp } from '../renderApp';

vi.mock('../../src/lib/auth/auth');
vi.mock('../../src/lib/data/events');
vi.mock('../../src/lib/data/checkin');
vi.mock('../../src/lib/data/attendance');

const GAME_NIGHT = sampleEvent({ id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e', title: 'Game Night', date: '2026-12-10' });
const AT_CHECKIN = `/events/${GAME_NIGHT.id}?tab=checkin`;

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

const OPEN_NOW: CheckinEvent = {
  eventId: GAME_NIGHT.id,
  title: 'Game Night',
  enabled: true,
  state: 'open',
  opensAt: minutesFromNow(-30),
  closesAt: minutesFromNow(120),
};

const someone = (id: string): Attendee => ({
  id,
  eventId: GAME_NIGHT.id,
  firstName: 'Sam',
  lastName: 'Rivera',
  email: 'rive5678@mylaurier.ca',
  answers: {},
  source: 'qr',
  addedBy: null,
  createdAt: minutesFromNow(-1),
});

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(listEvents).mockResolvedValue([GAME_NIGHT]);
  vi.mocked(getEventCheckin).mockResolvedValue({
    settings: { enabled: true, code: 'KQRT', formUrl: null },
    window: { opensAt: OPEN_NOW.opensAt!, closesAt: OPEN_NOW.closesAt! },
  });
  vi.mocked(listAttendance).mockResolvedValue([
    someone('4e2a9c1b-6d3f-4b8a-9e7c-5f1d2a3b4c6e'),
    someone('7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'),
    someone('9c8b7a6d-5e4f-4d3c-8b2a-1f0e9d8c7b6a'),
  ]);
  vi.mocked(watchAttendance).mockReturnValue(() => {});
});

// The Events page loads lazily, so its first render can take longer than a find's usual second on a busy run.
const FIRST_RENDER = { timeout: 3000 };

describe('the check-in banner on the Events page', () => {
  it('goes live while check-in is open, with the count and the code to read out', async () => {
    vi.mocked(getCheckinEvent).mockResolvedValue(OPEN_NOW);
    renderApp('/events');

    const banner = await screen.findByRole('region', { name: 'Live now: Game Night' }, FIRST_RENDER);
    expect(within(banner).getByRole('heading', { name: 'Game Night' })).toBeInTheDocument();
    expect(banner).toHaveTextContent(/Check-in open until \d{1,2}:\d{2} [AP]M/);
    expect(await within(banner).findByText(/· code KQRT$/)).toBeInTheDocument();
    // The count shows twice once the list loads: small beside the chip on a phone, big on a wide screen.
    await within(banner).findByText('checked in');
    expect(banner).toHaveTextContent('3 in');
    expect(banner).toHaveTextContent('3checked in');
    expect(within(banner).getByRole('link', { name: 'Open check-in' })).toHaveAttribute('href', AT_CHECKIN);
  });

  it('says what is next up and when its check-in opens', async () => {
    vi.mocked(getCheckinEvent).mockResolvedValue({
      ...OPEN_NOW,
      state: 'next',
      enabled: false,
      opensAt: '2026-12-10T23:00:00Z',
      closesAt: '2026-12-11T03:00:00Z',
    });
    renderApp('/events');

    const banner = await screen.findByRole('region', { name: 'Next up: Game Night' }, FIRST_RENDER);
    expect(banner).toHaveTextContent(/(Today|Thu, Dec 10) · check-in opens at 6:00 PM/);
    expect(within(banner).getByRole('link', { name: 'Get the card ready' })).toHaveAttribute('href', AT_CHECKIN);
    expect(listAttendance).not.toHaveBeenCalled();
  });

  it('asks for a start time when the next event has none', async () => {
    vi.mocked(getCheckinEvent).mockResolvedValue({ ...OPEN_NOW, state: 'next', opensAt: null, closesAt: null });
    renderApp('/events');

    const banner = await screen.findByRole('region', { name: 'Next up: Game Night' }, FIRST_RENDER);
    expect(banner).toHaveTextContent('Needs a start time before check-in can open');
  });

  it('offers to turn check-in on when the event is happening but check-in is off', async () => {
    vi.mocked(getCheckinEvent).mockResolvedValue({ ...OPEN_NOW, enabled: false });
    renderApp('/events');

    const banner = await screen.findByRole('region', { name: 'Happening now: Game Night' }, FIRST_RENDER);
    expect(banner).toHaveTextContent('Happening now, but check-in is off');
    expect(within(banner).getByRole('link', { name: 'Turn on check-in' })).toHaveAttribute('href', AT_CHECKIN);
  });

  it('shows nothing when no event is coming up', async () => {
    vi.mocked(getCheckinEvent).mockResolvedValue(null);
    renderApp('/events');

    expect(await screen.findByRole('heading', { name: 'Events' }, FIRST_RENDER)).toBeInTheDocument();
    expect(await screen.findByText('Game Night')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Live now|Next up|Happening now/ })).not.toBeInTheDocument();
  });

  it("stays out of the way when it can't be loaded", async () => {
    vi.mocked(getCheckinEvent).mockRejectedValue(new Error('offline'));
    renderApp('/events');

    expect(await screen.findByText('Game Night', {}, FIRST_RENDER)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Live now|Next up|Happening now/ })).not.toBeInTheDocument();
  });
});
