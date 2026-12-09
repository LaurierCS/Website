/** Tests the Feedback tab and feedback slide card through the actual admin routes. */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { listAttendance, watchAttendance } from '../../src/lib/data/attendance';
import { listFeedback, watchFeedback } from '../../src/lib/data/feedback';
import { getEventCheckin } from '../../src/lib/data/checkin';
import { listBuildings } from '../../src/lib/data/buildings';
import { listCompanies } from '../../src/lib/data/companies';
import { listDocuments } from '../../src/lib/data/event-documents';
import { listHosts } from '../../src/lib/data/event-hosts';
import { listPartners } from '../../src/lib/data/event-partners';
import { listRelated } from '../../src/lib/data/event-related';
import { listTopics } from '../../src/lib/data/event-topics';
import { getEvent, listEvents } from '../../src/lib/data/events';
import { downloadFile } from '../../src/lib/ui/download';
import { qrPath } from '../../src/lib/checkin/checkin-link';
import { UnavailableError } from '../../src/lib/server/errors';
import type { Attendee, EventCheckin } from '../../src/types/attendance';
import type { Feedback } from '../../src/types/feedback';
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
vi.mock('../../src/lib/data/feedback');
vi.mock('../../src/lib/ui/download');

const EVENT = sampleEvent({
  id: '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e',
  title: 'Game Night',
  date: '2026-12-10',
  slug: 'game-night-2026',
});
const AT_FEEDBACK = `/events/${EVENT.id}?tab=feedback`;
const AT_CHECKIN = `/events/${EVENT.id}?tab=checkin`;
const EVENT_CHECKIN: EventCheckin = {
  settings: { enabled: true, code: 'KQRT', formUrl: null },
  window: {
    opensAt: new Date(Date.now() - 1_800_000).toISOString(),
    closesAt: new Date(Date.now() + 7_200_000).toISOString(),
  },
};
const person = (firstName: string, lastName: string, email: string): Attendee => ({
  id: crypto.randomUUID(),
  eventId: EVENT.id,
  firstName,
  lastName,
  email,
  answers: {},
  source: 'qr',
  addedBy: null,
  createdAt: new Date().toISOString(),
});
const response = (attendanceId: string, fields: Partial<Feedback> = {}): Feedback => ({
  attendanceId,
  eventId: EVENT.id,
  firstName: 'Priya',
  lastName: 'Natarajan',
  email: 'nata4410@mylaurier.ca',
  rating: 4.5,
  comment: 'This was a thoughtful and useful event.',
  createdAt: '2026-12-11T00:02:00.000Z',
  updatedAt: '2026-12-11T00:02:00.000Z',
  ...fields,
});
const rows = [
  response('1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f'),
  response('2d8b1e4a-9c63-4f7d-a05e-4b3c2d1e0f9a', {
    firstName: 'Sam',
    lastName: 'Rivera',
    email: 'rive1234@mylaurier.ca',
    rating: 2.5,
    comment: null,
    createdAt: '2026-12-10T23:02:00.000Z',
    updatedAt: '2026-12-10T23:02:00.000Z',
  }),
];

beforeEach(() => {
  mockAccess(SAM_ADMIN);
  vi.mocked(getEvent).mockResolvedValue(EVENT);
  vi.mocked(listEvents).mockResolvedValue([EVENT]);
  vi.mocked(getEventCheckin).mockResolvedValue(EVENT_CHECKIN);
  vi.mocked(listBuildings).mockResolvedValue([]);
  vi.mocked(listTopics).mockResolvedValue([]);
  vi.mocked(listPartners).mockResolvedValue([]);
  vi.mocked(listCompanies).mockResolvedValue([]);
  vi.mocked(listDocuments).mockResolvedValue([]);
  vi.mocked(listRelated).mockResolvedValue([]);
  vi.mocked(listHosts).mockResolvedValue([]);
  vi.mocked(listAttendance).mockResolvedValue([
    person('Priya', 'Natarajan', 'nata4410@mylaurier.ca'),
    person('Sam', 'Rivera', 'rive1234@mylaurier.ca'),
  ]);
  vi.mocked(watchAttendance).mockReturnValue(() => {});
  vi.mocked(listFeedback).mockResolvedValue(rows);
  vi.mocked(watchFeedback).mockReturnValue(() => {});
  vi.mocked(downloadFile).mockImplementation(() => {});
});

describe('the Feedback tab', () => {
  it('shows the average, progress and named responses', async () => {
    renderApp(AT_FEEDBACK);
    expect(await screen.findByRole('tab', { name: 'Feedback' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('3.5', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText('from 2 responses')).toBeInTheDocument();
    expect(screen.getByText('of 2 checked in')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getByText('Priya')).toBeInTheDocument();
    expect(within(table).getByText('nata4410@mylaurier.ca')).toBeInTheDocument();
    expect(within(table).getByText('No comment')).toBeInTheDocument();
    expect(screen.getByText('Priya Natarajan · nata4410')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
    expect(screen.queryByText('Changes here save straight away.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  it('shows the empty state and disables export', async () => {
    vi.mocked(listFeedback).mockResolvedValue([]);
    renderApp(AT_FEEDBACK);
    expect(await screen.findByText('No feedback yet', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText('–')).toBeInTheDocument();
    expect(screen.getByText(/New responses show up here live/)).toBeInTheDocument();
    const exports = screen.getAllByRole('button', { name: 'Export CSV' });
    expect(exports.every((button) => button.hasAttribute('disabled'))).toBe(true);
  });

  it('sorts responses and opens a long comment in full', async () => {
    const longComment = 'I learned a lot. '.repeat(30);
    vi.mocked(listFeedback).mockResolvedValue([response(rows[0]!.attendanceId, { comment: longComment }), response('2d8b1e4a-9c63-4f7d-a05e-4b3c2d1e0f9a', {
      firstName: 'Sam', lastName: 'Rivera', rating: 2.5, comment: 'Short note', createdAt: '2026-12-10T23:02:00.000Z', updatedAt: '2026-12-10T23:02:00.000Z',
    })]);
    renderApp(AT_FEEDBACK);
    const table = await screen.findByRole('table', {}, { timeout: 3000 });
    await userEvent.click(within(table).getByRole('button', { name: 'Rating' }));
    const firstRow = within(table).getAllByRole('row')[1];
    expect(within(firstRow!).getByText('2.5')).toBeInTheDocument();
    await userEvent.click(within(table).getByRole('button', { name: 'Read comment by Priya Natarajan' }));
    expect(screen.getByRole('dialog', { name: 'Priya Natarajan' })).toHaveTextContent(longComment);
  });

  it('exports the requested columns and response values', async () => {
    renderApp(AT_FEEDBACK);
    await screen.findByRole('table', {}, { timeout: 3000 });
    await userEvent.click(screen.getAllByRole('button', { name: 'Export CSV' })[0]!);
    expect(downloadFile).toHaveBeenCalledWith(expect.objectContaining({
      text: expect.stringContaining('first_name,last_name,email,rating,comment,sent_at'),
    }));
    expect(vi.mocked(downloadFile).mock.calls[0]?.[0].text).toContain('Priya,Natarajan,nata4410@mylaurier.ca,4.5,');
  });

  it('shows a response received live', async () => {
    let onChange = () => {};
    vi.mocked(watchFeedback).mockImplementation((_eventId, callback) => { onChange = callback; return () => {}; });
    const revised = response(rows[0]!.attendanceId, { rating: 5, comment: 'Updated live.' });
    vi.mocked(listFeedback).mockResolvedValueOnce([rows[0]!]).mockResolvedValue([revised, rows[1]!]);
    renderApp(AT_FEEDBACK);
    expect(await screen.findByText('Priya')).toBeInTheDocument();
    onChange();
    const table = screen.getByRole('table');
    expect(await within(table).findByText('Sam')).toBeInTheDocument();
    await within(table).findByText('Updated live.');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
  });

  it('shows a load error and a retry action', async () => {
    vi.mocked(listFeedback).mockRejectedValue(new UnavailableError('Feedback could not be loaded.'));
    renderApp(AT_FEEDBACK);
    expect(await screen.findByRole('alert')).toHaveTextContent('Feedback could not be loaded.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

it("shows the feedback slide card with a QR code for lauriercs.org/feedback", async () => {
  renderApp(AT_CHECKIN);
  const qr = await screen.findByRole('img', { name: 'QR code for https://lauriercs.org/feedback' }, { timeout: 3000 });
  expect(qr.firstElementChild).toHaveAttribute('d', qrPath('https://lauriercs.org/feedback').path);
  expect(screen.getByRole('heading', { name: 'Card for feedback' })).toBeInTheDocument();
});
