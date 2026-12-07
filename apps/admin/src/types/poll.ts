/**
 * The home page's poll as the admin works with it, matching the v2 `polls` and `poll_options` tables (step 25): a
 * question with 2 to 4 options, a close date, and how many votes each option has. The limits live here, so the new
 * poll form and the checks on what Supabase sends back can't disagree.
 */
import { z } from 'zod';

export const QUESTION_MAX = 80;
export const OPTION_MAX = 40;
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 4;

export const PollOptionSchema = z.object({
  id: z.uuid(),
  /** 1 for the first option; the admin and the site colour options by it. */
  position: z.number().int().min(1).max(OPTIONS_MAX),
  label: z.string().min(1).max(OPTION_MAX),
  votes: z.number().int().min(0),
});
export type PollOption = Readonly<z.infer<typeof PollOptionSchema>>;

export const PollSchema = z.object({
  id: z.uuid(),
  question: z.string().min(1).max(QUESTION_MAX),
  /** When it closes by itself. */
  closesAt: z.iso.datetime({ offset: true }),
  /** When an admin closed it, or a newer poll replaced it; null while it hasn't been. */
  closedAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  /** Whether visitors can vote now, as the database works it out (`v2.poll_open`). */
  open: z.boolean(),
  /** In order, first option first. */
  options: z.array(PollOptionSchema).min(OPTIONS_MIN).max(OPTIONS_MAX),
});
export type Poll = Readonly<z.infer<typeof PollSchema>>;

/** A poll about to be started: its question, its options in order, and when it closes (an ISO time). */
export type NewPoll = Readonly<{ question: string; options: readonly string[]; closesAt: string }>;
