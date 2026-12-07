/**
 * A poll's options as bars: each filled to its share of the votes, in its own colour, with its count and percent.
 * The bars grow to their new length as votes come in live.
 */
import { sharePercent, totalVotes } from '../../lib/polls/poll-results';
import type { Poll } from '../../types/poll';
import { optionLook } from './poll-styles';

const votesWord = (votes: number) => (votes === 1 ? '1 vote' : `${votes} votes`);

export function PollResults({ poll }: { poll: Poll }) {
  const total = totalVotes(poll);

  return (
    <ul aria-label="Results" className="grid gap-3">
      {poll.options.map((option) => {
        const look = optionLook(option.position);
        const percent = sharePercent(option, total);
        return (
          <li key={option.id} className="relative overflow-hidden rounded-field bg-deep">
            <span
              aria-hidden="true"
              className={`absolute inset-y-0 left-0 transition-[width] duration-(--dur-slow) ease-out motion-reduce:transition-none ${look.bar}`}
              style={{ width: `${percent}%` }}
            />
            <span className="relative flex items-center justify-between gap-3 px-3 py-2 font-display text-sm font-bold">
              <span className="text-white">{option.label}</span>
              <span className={`shrink-0 ${look.text}`}>
                {votesWord(option.votes)} · {percent}%
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
