/**
 * The poll on the home page's desktop (`#announcements · poll`): the open poll as it comes from `polls` and
 * `poll_options`, checked here once, and what its window says: each option's share of the votes, how many votes
 * there are and when it closes. The vote this device made is remembered here too, so coming back shows the results.
 */
import { z } from 'zod';
import { clubToday, dayOfMonth, type IsoDate, longWeekday, monthName } from './dates';

const OptionSchema = z.object({
  id: z.uuid(),
  // 1 for the first option; the window colours options by it.
  position: z.number().int().min(1).max(4),
  label: z.string().trim().min(1),
  votes: z.number().int().min(0),
});

const PollRowSchema = z.object({
  id: z.uuid(),
  question: z.string().trim().min(1),
  closes_at: z.iso.datetime({ offset: true }),
  poll_options: z.array(OptionSchema).min(2).max(4),
});

export type PollOption = Readonly<z.infer<typeof OptionSchema>>;

export type Poll = Readonly<{
  id: string;
  question: string;
  /** When it closes by itself, as an ISO time. */
  closesAt: string;
  /** In order, first option first. */
  options: readonly PollOption[];
}>;

/** A `polls` row with its `poll_options` as a `Poll`, or null when it can't be shown. */
export function toPoll(row: unknown): Poll | null {
  const parsed = PollRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { id, question, closes_at, poll_options } = parsed.data;
  return { id, question, closesAt: closes_at, options: poll_options.toSorted((a, b) => a.position - b.position) };
}

/** A vote count as it changes live: the option and its new total. */
const VotesSchema = z.object({ id: z.uuid(), votes: z.number().int().min(0) });
export type OptionVotes = Readonly<z.infer<typeof VotesSchema>>;

/** A changed `poll_options` row as the option and its votes, or null when it isn't one. */
export function toOptionVotes(row: unknown): OptionVotes | null {
  const parsed = VotesSchema.safeParse(row);
  return parsed.success ? parsed.data : null;
}

/** Whether the poll still takes votes at `now`. An admin closing it early shows up as a change, not here. */
export function isOpenAt(poll: Pick<Poll, 'closesAt'>, now: Date = new Date()): boolean {
  return new Date(poll.closesAt).getTime() > now.getTime();
}

export function totalVotes(options: readonly Pick<PollOption, 'votes'>[]): number {
  return options.reduce((total, option) => total + option.votes, 0);
}

/** An option's share of `total` as a whole percent; 0 before anyone has voted. */
export function sharePercent(votes: number, total: number): number {
  return total === 0 ? 0 : Math.round((votes / total) * 100);
}

/** "1 vote", "128 votes". */
export function votesText(count: number): string {
  return count === 1 ? '1 vote' : `${count} votes`;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const daysApart = (from: IsoDate, to: IsoDate) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

/**
 * When the poll closes, in Toronto, the way its footer says it: "closes today", "closes tomorrow", "closes Friday"
 * within the week, then "closes Dec 12".
 */
export function closesText(closesAt: string, now: Date = new Date()): string {
  const day = clubToday(new Date(closesAt));
  const away = daysApart(clubToday(now), day);
  if (away <= 0) return 'closes today';
  if (away === 1) return 'closes tomorrow';
  if (away < 7) return `closes ${longWeekday(day)}`;
  return `closes ${monthName(day)} ${dayOfMonth(day)}`;
}

/** Where a poll's window is: waiting for a pick, showing results after one, or showing results once it closed. */
export type PollStage = 'pick' | 'voted' | 'closed';

/**
 * The window's footer: "128 votes · closes Friday" while it's open and "129 votes · closed" once it closes. The
 * window adds "pick one, then vote" itself before a pick, on a desktop window with room for it.
 */
export function footerText(
  poll: Readonly<{ total: number; closesAt: string; stage: PollStage }>,
  words: Readonly<{ closed: string }>,
  now: Date = new Date(),
): string {
  const when = poll.stage === 'closed' ? words.closed : closesText(poll.closesAt, now);
  return `${votesText(poll.total)} · ${when}`;
}

/** The pick this device made in a poll. */
const PickSchema = z.object({ pollId: z.string(), optionId: z.string() });
type DevicePick = Readonly<z.infer<typeof PickSchema>>;

export const PICK_KEY = 'lcs-poll-pick';

/**
 * The option this device voted for in `pollId`, or null. Only the latest poll's pick is kept, so a new poll
 * starts with nothing picked.
 */
export function rememberedPick(storage: Storage | null, pollId: string): string | null {
  try {
    const saved = storage?.getItem(PICK_KEY);
    if (!saved) return null;
    const parsed = PickSchema.safeParse(JSON.parse(saved));
    return parsed.success && parsed.data.pollId === pollId ? parsed.data.optionId : null;
  } catch {
    return null;
  }
}

/** Remembers `pick`, or forgets it with null. A browser that refuses storage simply doesn't remember. */
export function rememberPick(storage: Storage | null, pick: DevicePick | null): void {
  try {
    if (pick) storage?.setItem(PICK_KEY, JSON.stringify(pick));
    else storage?.removeItem(PICK_KEY);
  } catch {
    // Nothing to do: remembering is a convenience.
  }
}
