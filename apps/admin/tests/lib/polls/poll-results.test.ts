/** Tests what a poll's numbers say: totals, shares, which poll is open and how a poll ended. */
import { leaders, outcome, sharePercent, splitPolls, totalVotes } from '../../../src/lib/polls/poll-results';
import type { Poll } from '../../../src/types/poll';

const poll = (votes: readonly number[], more: Partial<Poll> = {}): Poll => ({
  id: crypto.randomUUID(),
  question: 'What should the next workshop be?',
  closesAt: '2026-12-20T04:59:00Z',
  closedAt: null,
  createdAt: '2026-12-06T18:00:00Z',
  open: false,
  options: votes.map((count, index) => ({
    id: crypto.randomUUID(),
    position: index + 1,
    label: ['Git, the basics', 'Resume review', 'Intro to React', 'Rust'][index] ?? 'Other',
    votes: count,
  })),
  ...more,
});

describe('totalVotes and sharePercent', () => {
  it('adds up the votes and rounds each share to a whole percent', () => {
    const workshop = poll([54, 40, 35]);
    const total = totalVotes(workshop);

    expect(total).toBe(129);
    expect(workshop.options.map((option) => sharePercent(option, total))).toEqual([42, 31, 27]);
  });

  it('gives every option 0% before anyone votes', () => {
    const fresh = poll([0, 0]);

    expect(sharePercent(fresh.options[0]!, totalVotes(fresh))).toBe(0);
  });
});

describe('splitPolls', () => {
  it('finds the open poll and keeps the rest as past polls, in order', () => {
    const older = poll([3, 1]);
    const open = poll([1, 1], { open: true });
    const oldest = poll([0, 2]);

    expect(splitPolls([open, older, oldest])).toEqual({ open, past: [older, oldest] });
  });

  it('has no open poll when none is open', () => {
    const closed = poll([1, 2]);

    expect(splitPolls([closed])).toEqual({ open: null, past: [closed] });
  });
});

describe('leaders and outcome', () => {
  it('names the winner', () => {
    expect(outcome(poll([54, 40, 35]))).toBe('Won: Git, the basics');
  });

  it('names every option in a tie', () => {
    expect(leaders(poll([5, 5, 1]))).toHaveLength(2);
    expect(outcome(poll([5, 5]))).toBe('Tied: Git, the basics and Resume review');
    expect(outcome(poll([2, 2, 2]))).toBe('Tied: Git, the basics, Resume review and Intro to React');
  });

  it('says so when nobody voted', () => {
    expect(leaders(poll([0, 0]))).toEqual([]);
    expect(outcome(poll([0, 0]))).toBe('No votes');
  });
});
