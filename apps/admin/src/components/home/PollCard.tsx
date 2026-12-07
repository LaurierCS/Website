/**
 * The poll card on the Home page: whether a poll is open and until when, its live results, and the buttons to
 * start a new one or close this one early. Closing asks first, because a closed poll can't be opened again.
 */
import { useState } from 'react';
import { useClosePoll } from '../../hooks/usePolls';
import { totalVotes } from '../../lib/polls/poll-results';
import { messageFor } from '../../lib/server/errors';
import { clubDay } from '../../lib/time/dates';
import type { Poll } from '../../types/poll';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { NewPollSheet } from './NewPollSheet';
import { PollResults } from './PollResults';

type PollCardProps = {
  /** The poll visitors can vote in now, or null when none is open. */
  poll: Poll | null;
};

export function PollCard({ poll }: PollCardProps) {
  const [starting, setStarting] = useState(false);
  const [closing, setClosing] = useState(false);
  const close = useClosePoll();

  const total = poll ? totalVotes(poll) : 0;

  return (
    <section aria-labelledby="poll-title" className="grid content-start gap-5 rounded-card bg-slate px-5 py-5 sm:px-7 sm:py-6.5">
      <div className="grid gap-1">
        <h2 id="poll-title" className="text-2xl font-extrabold">
          Poll
        </h2>
        <p className="text-sm text-text-2">
          Shows in the bottom-left window of the home page. Visitors see the results after they vote.
        </p>
      </div>

      <p role="status" className={`flex items-center gap-2 font-display text-sm font-bold ${poll ? 'text-live' : 'text-muted'}`}>
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${poll ? 'bg-live' : 'bg-line'}`} />
        {poll ? `Open · closes ${clubDay(poll.closesAt)}` : 'No poll open'}
      </p>

      {poll ? (
        <div className="grid gap-4">
          <h3 className="text-lg font-bold">{poll.question}</h3>
          <PollResults poll={poll} />
          <p className="text-sm text-text-2">
            {total === 1 ? '1 vote so far.' : `${total} votes so far.`} Each device votes once.
          </p>
        </div>
      ) : (
        <p className="text-text-2">With no poll open, the home page shows the terminal in its place.</p>
      )}

      <div className="flex flex-wrap gap-3">
        <Button variant="primary" size="small" onClick={() => setStarting(true)}>
          New poll
        </Button>
        {poll && (
          <Button variant="quiet" size="small" onClick={() => setClosing(true)}>
            Close poll now
          </Button>
        )}
      </div>

      {starting && <NewPollSheet replacing={poll} onDone={() => setStarting(false)} onClose={() => setStarting(false)} />}
      {closing && poll && (
        <ConfirmDialog
          kind="close"
          question={`Close "${poll.question}"?`}
          detail="It moves to Past polls, and the home page shows the terminal until you start another."
          confirmLabel="Close poll"
          pendingLabel="Closing…"
          pending={close.isPending}
          error={close.isError ? messageFor(close.error) : null}
          onConfirm={() => close.mutate(poll.id, { onSuccess: () => setClosing(false) })}
          onCancel={() => {
            close.reset();
            setClosing(false);
          }}
        />
      )}
    </section>
  );
}
