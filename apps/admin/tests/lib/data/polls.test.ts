/** Tests reading, starting, closing and watching the home page's polls. */
import { closePoll, listPolls, POLLS_SHOWN, startPoll, watchPolls } from '../../../src/lib/data/polls';
import { UnavailableError } from '../../../src/lib/server/errors';
import type { Poll } from '../../../src/types/poll';
import { installV2Rpc, installV2Supabase } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const POLL_ID = '5d1c9e7a-2b3f-4a6d-8c1e-9f0a1b2c3d4e';
const option = (position: number, label: string, votes: number) => ({
  id: `0b9c6a2e-4f1d-4c3a-9e8b-7a6d5c4b3a2${position}`,
  position,
  label,
  votes,
});

const ROW = {
  id: POLL_ID,
  question: 'What should the next workshop be?',
  closes_at: '2026-12-20T04:59:00+00:00',
  closed_at: null,
  created_at: '2026-12-06T18:00:00.123456+00:00',
  poll_open: true,
  // Supabase doesn't promise the order of joined rows.
  poll_options: [option(2, 'Resume review', 40), option(1, 'Git, the basics', 54)],
};

const WORKSHOP: Poll = {
  id: POLL_ID,
  question: ROW.question,
  closesAt: ROW.closes_at,
  closedAt: null,
  createdAt: ROW.created_at,
  open: true,
  options: [option(1, 'Git, the basics', 54), option(2, 'Resume review', 40)],
};

describe('listPolls', () => {
  function installList(result: Readonly<{ data: unknown; error: unknown }>) {
    const limit = vi.fn().mockResolvedValue(result);
    const order = vi.fn(() => ({ limit }));
    const select = vi.fn(() => ({ order }));
    installV2Supabase({ polls: { select } });
    return { select, order, limit };
  }

  it('turns rows into polls, newest first, with their options in order and whether each is open', async () => {
    const { select, order, limit } = installList({ data: [ROW], error: null });

    expect(await listPolls()).toEqual([WORKSHOP]);
    expect(select).toHaveBeenCalledWith(expect.stringContaining('poll_open'));
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(POLLS_SHOWN);
  });

  it('leaves out a malformed poll and logs it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    installList({ data: [ROW, { ...ROW, id: 'broken', poll_options: [] }], error: null });

    expect(await listPolls()).toEqual([WORKSHOP]);
    expect(warn).toHaveBeenCalledWith('polls.row_skipped', expect.objectContaining({ id: 'broken' }));
  });

  it('reports a failed read as unavailable', async () => {
    installList({ data: null, error: { message: 'boom' } });

    await expect(listPolls()).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('startPoll', () => {
  const NEW_POLL = { question: 'Pick one', options: ['Python', 'Rust'], closesAt: '2026-12-20T04:59:00.000Z' };

  it('starts it through the database and returns its id', async () => {
    const rpc = installV2Rpc({ data: POLL_ID, error: null });

    expect(await startPoll(NEW_POLL)).toBe(POLL_ID);
    expect(rpc).toHaveBeenCalledWith('start_poll', {
      question: 'Pick one',
      options: ['Python', 'Rust'],
      closes_at: NEW_POLL.closesAt,
    });
  });

  it('reports a refusal, or an answer that is not an id, as unavailable', async () => {
    installV2Rpc({ data: null, error: { message: 'Only admins can change the home page.', code: '42501' } });
    await expect(startPoll(NEW_POLL)).rejects.toThrow("The poll couldn't be started.");

    installV2Rpc({ data: 'not-an-id', error: null });
    await expect(startPoll(NEW_POLL)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('closePoll', () => {
  it('closes it through the database', async () => {
    const rpc = installV2Rpc({ data: 1, error: null });

    await closePoll(POLL_ID);
    expect(rpc).toHaveBeenCalledWith('close_poll', { poll_id: POLL_ID });
  });

  it('is fine when someone already closed it', async () => {
    installV2Rpc({ data: 0, error: null });

    await expect(closePoll(POLL_ID)).resolves.toBeUndefined();
  });

  it('reports a refusal as unavailable', async () => {
    installV2Rpc({ data: null, error: { message: 'denied' } });

    await expect(closePoll(POLL_ID)).rejects.toThrow("The poll couldn't be closed.");
  });
});

describe('watchPolls', () => {
  it('listens for any change to polls and their votes, and stops when asked', () => {
    const channel = { on: vi.fn(), subscribe: vi.fn() };
    channel.on.mockReturnValue(channel);
    channel.subscribe.mockReturnValue(channel);
    const removeChannel = vi.fn().mockResolvedValue('ok');
    installV2Supabase({}, { channel: vi.fn(() => channel), removeChannel });
    const onChange = vi.fn();

    const stop = watchPolls(onChange);

    expect(channel.on).toHaveBeenCalledWith('postgres_changes', { event: '*', schema: 'v2', table: 'polls' }, onChange);
    expect(channel.on).toHaveBeenCalledWith(
      'postgres_changes',
      { event: '*', schema: 'v2', table: 'poll_options' },
      onChange,
    );
    stop();
    expect(removeChannel).toHaveBeenCalledWith(channel);
  });
});
