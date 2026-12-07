/**
 * What a poll's numbers say: how many voted, each option's share, which poll is open now and which one won. Kept
 * apart from the cards that show them, so the rounding and the ties are tested once.
 */
import type { Poll, PollOption } from '../../types/poll';

export function totalVotes(poll: Poll): number {
  return poll.options.reduce((sum, option) => sum + option.votes, 0);
}

/** An option's share of the votes as a whole percent; 0 before anyone has voted. */
export function sharePercent(option: PollOption, total: number): number {
  return total === 0 ? 0 : Math.round((option.votes / total) * 100);
}

/** The poll visitors can vote in now, if any, and the ones before it, newest first. */
export function splitPolls(polls: readonly Poll[]): Readonly<{ open: Poll | null; past: readonly Poll[] }> {
  const open = polls.find((poll) => poll.open) ?? null;
  return { open, past: polls.filter((poll) => poll !== open) };
}

/** The options with the most votes: one, or several when they tie. None when nobody voted. */
export function leaders(poll: Poll): readonly PollOption[] {
  const most = Math.max(...poll.options.map((option) => option.votes));
  return most === 0 ? [] : poll.options.filter((option) => option.votes === most);
}

/** How a past poll ended, in a few words: "Won: Git, the basics", "Tied: A and B", or "No votes". */
export function outcome(poll: Poll): string {
  const top = leaders(poll).map((option) => option.label);
  if (top.length === 0) return 'No votes';
  if (top.length === 1) return `Won: ${top[0]}`;
  return `Tied: ${top.slice(0, -1).join(', ')} and ${top.at(-1)}`;
}
