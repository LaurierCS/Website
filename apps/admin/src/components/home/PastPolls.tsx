/**
 * The polls that have closed, newest first, each with how it ended, how many voted and the day it closed.
 */
import { outcome, totalVotes } from '../../lib/polls/poll-results';
import { clubDay } from '../../lib/time/dates';
import type { Poll } from '../../types/poll';

export function PastPolls({ polls }: { polls: readonly Poll[] }) {
  return (
    <section aria-labelledby="past-polls-title" className="grid gap-4 rounded-card bg-slate px-5 py-5 sm:px-7 sm:py-6.5">
      <h2 id="past-polls-title" className="text-2xl font-extrabold">
        Past polls
      </h2>
      {polls.length === 0 ? (
        <p className="text-text-2">Polls show up here once they close.</p>
      ) : (
        <ul className="grid gap-3">
          {polls.map((poll) => {
            const total = totalVotes(poll);
            return (
              <li
                key={poll.id}
                className="grid gap-1 rounded-field bg-deep px-4 py-3 sm:flex sm:items-center sm:justify-between sm:gap-4"
              >
                <span className="font-display font-bold">{poll.question}</span>
                <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  <span className="font-display font-bold text-yellow">{outcome(poll)}</span>
                  <span className="text-text-2">
                    {total === 1 ? '1 vote' : `${total} votes`} · Closed {clubDay(poll.closedAt ?? poll.closesAt)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
