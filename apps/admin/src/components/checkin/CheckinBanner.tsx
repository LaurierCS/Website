/**
 * The banner on the Events page for the event check-in is about right now, so the exec at the door gets to it in
 * one press. While check-in is open it is green and live: how many are in and the code to read out. Before that
 * it says what is next up and when check-in opens, so the card can go on the slides ahead of time. Nothing shows
 * when no event is coming up, or while that can't be loaded (the list below says when Supabase is down).
 */
import { ArrowRight, Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAttendance } from '../../hooks/useAttendance';
import { useCheckinEvent, useEventCheckin } from '../../hooks/useCheckin';
import { clubDay, clubTime } from '../../lib/time/dates';
import type { CheckinEvent } from '../../types/attendance';
import { editEventLink } from '../events/edit-tabs';
import { ButtonLink } from '../ui/ButtonLink';

export function CheckinBanner() {
  const { data: event } = useCheckinEvent();
  if (!event) return null;
  if (event.state === 'open' && event.enabled && event.closesAt) {
    return <LiveBanner eventId={event.eventId} title={event.title} closesAt={event.closesAt} />;
  }
  return <ComingBanner event={event} />;
}

type LiveBannerProps = { eventId: string; title: string; closesAt: string };

/** Check-in is open: the count and the code, live. */
function LiveBanner({ eventId, title, closesAt }: LiveBannerProps) {
  const checkin = useEventCheckin(eventId);
  const attendance = useAttendance(eventId);
  const code = checkin.data?.settings.code;
  const count = attendance.data?.length;

  return (
    <Frame live label={`Live now: ${title}`}>
      <div className="flex items-center gap-3 sm:contents">
        <Chip live>Live now</Chip>
        {count !== undefined && (
          <p className="ml-auto font-display text-sm font-bold text-text-2 sm:hidden">
            <span className="text-live">{count}</span> in
          </p>
        )}
      </div>
      <Heading title={title}>
        Check-in open until {clubTime(closesAt)}
        {code && ` · code ${code}`}
      </Heading>
      {count !== undefined && (
        <p className="flex items-baseline gap-2 max-sm:hidden">
          <span className="font-display text-4xl font-extrabold text-live">{count}</span>
          <span className="font-display text-sm font-bold text-text-2">checked in</span>
        </p>
      )}
      <ButtonLink to={editEventLink(eventId, 'checkin')} variant="primary" size="small" className="max-sm:w-full">
        Open check-in
        <ArrowRight aria-hidden="true" className="size-4" />
      </ButtonLink>
    </Frame>
  );
}

/** Not open yet (or open but switched off): what's next and when check-in opens. */
function ComingBanner({ event }: { event: CheckinEvent }) {
  const happeningNow = event.state === 'open';
  const when = happeningNow
    ? 'Happening now, but check-in is off'
    : event.opensAt
      ? `${clubDay(event.opensAt)} · check-in opens at ${clubTime(event.opensAt)}`
      : 'Needs a start time before check-in can open';

  return (
    // Next up only helps on a wide screen, where the card gets made; at the door, a phone only needs Live now.
    <Frame live={false} label={`${happeningNow ? 'Happening now' : 'Next up'}: ${event.title}`} phone={happeningNow}>
      <Chip live={false}>
        <Clock aria-hidden="true" className="size-3.5 text-yellow" strokeWidth={2.5} />
        {happeningNow ? 'Happening now' : 'Next up'}
      </Chip>
      <Heading title={event.title}>{when}</Heading>
      <ButtonLink to={editEventLink(event.eventId, 'checkin')} variant="quiet" size="small" className="max-sm:w-full">
        {happeningNow ? 'Turn on check-in' : 'Get the card ready'}
        <ArrowRight aria-hidden="true" className="size-4" />
      </ButtonLink>
    </Frame>
  );
}

type FrameProps = { live: boolean; label: string; phone?: boolean; children: ReactNode };

function Frame({ live, label, phone = true, children }: FrameProps) {
  return (
    <section
      aria-label={label}
      className={`mt-6 grid gap-3 rounded-card border-2 bg-well px-5 py-4 sm:flex sm:items-center sm:gap-5 ${
        live ? 'border-live' : 'border-line'
      } ${phone ? '' : 'max-sm:hidden'}`}
    >
      {children}
    </section>
  );
}

function Chip({ live, children }: { live: boolean; children: ReactNode }) {
  return (
    <p
      className={`inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-display text-xs font-extrabold tracking-widest uppercase ${
        live ? 'bg-live text-ink' : 'bg-card text-white'
      }`}
    >
      {live && <span aria-hidden="true" className="size-1.5 rounded-full bg-ink" />}
      {children}
    </p>
  );
}

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 flex-1 gap-0.5">
      <h2 className="truncate text-xl font-extrabold">{title}</h2>
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}
