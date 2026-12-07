/**
 * The Home page: what the public site's home page shows that execs can change. For now that is the poll, with its
 * live results and the polls before it. Everything here saves the moment it is changed, so there is no save button.
 */
import { RotateCw, Zap } from 'lucide-react';
import { PastPolls } from '../components/home/PastPolls';
import { PollCard } from '../components/home/PollCard';
import { Button } from '../components/ui/Button';
import { ScrapbookWord } from '../components/ui/ScrapbookWord';
import { StateBlock } from '../components/ui/StateBlock';
import { usePolls } from '../hooks/usePolls';
import { splitPolls } from '../lib/polls/poll-results';
import { messageFor } from '../lib/server/errors';

export function HomePage() {
  return (
    <main className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-8">
      <div className="grid gap-3">
        <h1>
          <ScrapbookWord word="Home" className="text-hero" />
        </h1>
        <p className="flex items-center gap-2 text-sm text-muted">
          <Zap aria-hidden="true" className="size-4 text-yellow" />
          Changes here save straight away.
        </p>
      </div>
      <Polls />
    </main>
  );
}

/** The poll card and past polls, or why they aren't shown: still loading, or failed. */
function Polls() {
  const polls = usePolls();

  switch (polls.status) {
    case 'pending':
      return (
        <div role="status" aria-label="Loading the polls" className="grid gap-6 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-card bg-slate motion-reduce:animate-none" />
          <div className="h-40 animate-pulse rounded-card bg-slate motion-reduce:animate-none lg:col-span-2" />
        </div>
      );
    case 'error':
      return (
        <StateBlock
          tone="failed"
          mascot="doug"
          title="The polls didn't load"
          body={messageFor(polls.error)}
          action={
            <Button
              variant="quiet"
              size="small"
              icon={<RotateCw aria-hidden="true" className="size-4" strokeWidth={2.5} />}
              onClick={() => void polls.refetch()}
            >
              Try again
            </Button>
          }
        />
      );
    case 'success': {
      const { open, past } = splitPolls(polls.data);
      return (
        <div className="grid gap-6 lg:grid-cols-2">
          <PollCard poll={open} />
          <div className="lg:col-span-2">
            <PastPolls polls={past} />
          </div>
        </div>
      );
    }
  }
}
