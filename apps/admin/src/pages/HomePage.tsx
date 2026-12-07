/**
 * The Home page: what the public site's home page shows that execs can change. The poll and the doodle board sit
 * side by side with the sticky note and the room poster under them, and the past polls at the bottom. Each card
 * loads on its own, so one failing leaves the others working. Everything saves the moment it is changed, so there
 * is no save button.
 */
import { Zap } from 'lucide-react';
import { DoodleBoardCard } from '../components/home/DoodleBoardCard';
import { HomeCardFailed, HomeCardLoading } from '../components/home/HomeCardState';
import { PastPolls } from '../components/home/PastPolls';
import { PollCard } from '../components/home/PollCard';
import { RoomPosterCard } from '../components/home/RoomPosterCard';
import { StickyNoteCard } from '../components/home/StickyNoteCard';
import { ScrapbookWord } from '../components/ui/ScrapbookWord';
import { useDoodleBoard } from '../hooks/useDoodleBoard';
import { useHomeSettings } from '../hooks/useHomeSettings';
import { usePolls } from '../hooks/usePolls';
import { splitPolls } from '../lib/polls/poll-results';
import { messageFor } from '../lib/server/errors';

type Polls = ReturnType<typeof usePolls>;

export function HomePage() {
  // Read once and shared: each reader would open its own live feed, and Supabase refuses a second feed on the same
  // channel while the first is open, which takes the whole page down.
  const polls = usePolls();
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
      {/* Equal rows, so the four cards are one size on desktop whatever each holds. */}
      <div className="grid gap-6 lg:auto-rows-fr lg:grid-cols-2">
        <Poll polls={polls} />
        <Board />
        <StickyNote />
        <RoomPoster />
      </div>
      <Past polls={polls} />
    </main>
  );
}

function Poll({ polls }: { polls: Polls }) {
  if (polls.status === 'pending') return <HomeCardLoading label="Loading the poll" />;
  if (polls.status === 'error') {
    return <HomeCardFailed title="Poll" message={messageFor(polls.error)} onRetry={() => void polls.refetch()} />;
  }
  return <PollCard poll={splitPolls(polls.data).open} />;
}

function Board() {
  const settings = useHomeSettings();
  const board = useDoodleBoard();
  if (settings.status === 'pending' || board.status === 'pending') return <HomeCardLoading label="Loading the board" />;
  if (settings.status === 'error' || board.status === 'error') {
    const retry = () => {
      if (settings.isError) void settings.refetch();
      if (board.isError) void board.refetch();
    };
    return <HomeCardFailed title="Doodle board" message={messageFor(settings.error ?? board.error)} onRetry={retry} />;
  }
  return <DoodleBoardCard drawingOn={settings.data.drawingOn} board={board.data} />;
}

function StickyNote() {
  const settings = useHomeSettings();
  if (settings.status === 'pending') return <HomeCardLoading label="Loading the sticky note" />;
  if (settings.status === 'error') {
    return <HomeCardFailed title="Sticky note" message={messageFor(settings.error)} onRetry={() => void settings.refetch()} />;
  }
  return <StickyNoteCard savedLines={settings.data.stickyLines} />;
}

function RoomPoster() {
  const settings = useHomeSettings();
  if (settings.status === 'pending') return <HomeCardLoading label="Loading the room poster" />;
  if (settings.status === 'error') {
    return <HomeCardFailed title="Room poster" message={messageFor(settings.error)} onRetry={() => void settings.refetch()} />;
  }
  return <RoomPosterCard settings={settings.data} />;
}

function Past({ polls }: { polls: Polls }) {
  // While loading or failed, the poll card above already says so.
  if (polls.status !== 'success') return null;
  return <PastPolls polls={splitPolls(polls.data).past} />;
}
