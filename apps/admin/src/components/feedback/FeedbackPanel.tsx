/** The read-only Feedback tab: live response summary, sortable rows, comment sheet and CSV export. */
import { RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useAttendance } from '../../hooks/useAttendance';
import { useFeedback } from '../../hooks/useFeedback';
import { useNow } from '../../hooks/useNow';
import {
  nextFeedbackSort,
  NEWEST_FEEDBACK_FIRST,
  sortFeedback,
  type FeedbackSort,
  type FeedbackSortColumn,
} from '../../lib/feedback/feedback-list';
import { csvFile } from '../../lib/csv/csv-formats';
import { feedbackExport } from '../../lib/csv/feedback-csv';
import { messageFor } from '../../lib/server/errors';
import { clubToday } from '../../lib/time/dates';
import type { Feedback } from '../../types/feedback';
import { Button } from '../ui/Button';
import { ErrorBanner } from '../ui/ErrorBanner';
import { ExportCsvButton } from '../ui/ExportCsvButton';
import { Sheet } from '../ui/Sheet';
import { StateBlock } from '../ui/StateBlock';
import { Loader } from '../ui/Loader';
import { LivePill } from '../checkin/LivePill';
import { FeedbackRows } from './FeedbackRows';
import { FeedbackSummary } from './FeedbackSummary';
import { DoorListTable } from '../checkin/DoorListTable';
import { FEEDBACK_LABELS as words } from './feedback-labels';

const TICK_MS = 15_000;
const SHOWN_AT_FIRST = 5;

export function FeedbackPanel({ eventId }: { eventId: string }) {
  const feedback = useFeedback(eventId);
  const attendance = useAttendance(eventId);
  const now = useNow(TICK_MS);
  const [sort, setSort] = useState<FeedbackSort>(NEWEST_FEEDBACK_FIRST);
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<Feedback | null>(null);
  const rows = feedback.data;
  const sorted = rows ? sortFeedback(rows, sort) : [];
  const visible = showAll ? sorted : sorted.slice(0, SHOWN_AT_FIRST);
  const newest = rows?.[0];
  const exportFile = rows?.length ? () => csvFile(feedbackExport, rows, clubToday()) : null;

  return (
    <div className="grid grid-cols-1 gap-6">
      <FeedbackSummary
        ratings={rows?.map((row) => row.rating) ?? []}
        attendanceCount={attendance.data?.length ?? 0}
      />
      <section aria-labelledby="feedback-responses-title" className="grid grid-cols-1 gap-4 rounded-card bg-slate px-4.5 py-5 sm:gap-5 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="feedback-responses-title" className="text-xl font-extrabold sm:text-2xl">
            {words.responsesTitle}
          </h2>
          <LivePill label={words.live} />
          <div className="ml-auto hidden sm:block"><ExportCsvButton getFile={exportFile} /></div>
        </div>
        {feedback.isError ? (
          <div className="grid justify-items-start gap-3">
            <ErrorBanner title={messageFor(feedback.error)} body={words.errorBody} />
            <Button
              variant="quiet"
              size="small"
              icon={<RotateCw aria-hidden="true" className="size-4" />}
              onClick={() => void feedback.refetch()}
            >
              {words.tryAgain}
            </Button>
          </div>
        ) : rows === undefined ? (
          <Loader label={words.loading} compact />
        ) : rows.length === 0 ? (
          <StateBlock tone="calm" mascot="coco" title={words.noFeedback} body={words.emptyBody} />
        ) : (
          <div className="overflow-hidden rounded-field bg-well">
            <div className="max-md:hidden">
              <DoorListTable
                variant="feedback"
                rows={visible}
                newest={newest}
                sort={sort}
                now={now}
                onSort={(column: FeedbackSortColumn) => setSort((current) => nextFeedbackSort(current, column))}
                onComment={setOpen}
              />
            </div>
            <div className="md:hidden">
              <FeedbackRows rows={visible} newest={newest} now={now} onComment={setOpen} />
            </div>
            {sorted.length > SHOWN_AT_FIRST && (
              <button
                type="button"
                onClick={() => setShowAll((shown) => !shown)}
                className="block min-h-11 w-full cursor-pointer px-4 font-display text-sm font-bold text-sky underline-offset-4 hover:underline"
              >
                {showAll ? words.showLatest : words.showAll(sorted.length)}
              </button>
            )}
          </div>
        )}
        <div className="sm:hidden"><ExportCsvButton getFile={exportFile} short /></div>
      </section>
      {open && (
        <Sheet
          kicker={<>{open.rating} / 5 · {open.email}</>}
          title={`${open.firstName} ${open.lastName}`}
          closeLabel={words.close}
          onClose={() => setOpen(null)}
        >
          <p className="whitespace-pre-wrap break-words text-text-2">{open.comment ?? words.noComment}</p>
        </Sheet>
      )}
    </div>
  );
}
