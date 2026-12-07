/**
 * The new poll form's values and how they turn into the poll that is started. The limits come from `types/poll`,
 * the same ones the database checks, so the form says what's wrong before Supabase has to refuse it.
 */
import { z } from 'zod';
import { type NewPoll, OPTION_MAX, OPTIONS_MAX, OPTIONS_MIN, QUESTION_MAX } from '../../types/poll';
import { clubEndOfDay, clubToday } from '../time/dates';

// Empty options are already asked to be filled in, so two of them aren't also called repeats.
const sameLabel = (a: string, b: string) => a.trim() !== '' && a.trim().toLowerCase() === b.trim().toLowerCase();

/** The form's rules. `today` is the club's `YYYY-MM-DD` today, passed in so the rules can be tested on any day. */
export function pollFormSchema(today: string = clubToday()) {
  return z.object({
    question: z
      .string()
      .trim()
      .min(1, 'Ask a question.')
      .max(QUESTION_MAX, `Keep the question to ${QUESTION_MAX} characters.`),
    options: z
      .array(
        z.object({
          label: z
            .string()
            .trim()
            .min(1, 'Fill in this option, or remove it.')
            .max(OPTION_MAX, `Keep each option to ${OPTION_MAX} characters.`),
        }),
      )
      .min(OPTIONS_MIN)
      .max(OPTIONS_MAX)
      .superRefine((options, context) => {
        options.forEach((option, index) => {
          if (options.slice(0, index).some((earlier) => sameLabel(earlier.label, option.label))) {
            context.addIssue({ code: 'custom', path: [index, 'label'], message: 'Another option already says this.' });
          }
        });
      }),
    // A `YYYY-MM-DD` day from the date picker; the poll closes at the end of it.
    closesOn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Pick the day it closes.', abort: true })
      .refine((day) => day >= today, "Pick today or a later day. A poll can't close in the past."),
  });
}

export type PollFormValues = z.input<ReturnType<typeof pollFormSchema>>;

/** An empty form with the fewest options a poll has. */
export const EMPTY_POLL_FORM: PollFormValues = {
  question: '',
  options: Array.from({ length: OPTIONS_MIN }, () => ({ label: '' })),
  closesOn: '',
};

/** The poll as it is started: trimmed words, and closing at the end of the chosen day in the club's zone. */
export function toNewPoll(values: z.output<ReturnType<typeof pollFormSchema>>): NewPoll {
  return {
    question: values.question,
    options: values.options.map((option) => option.label),
    closesAt: clubEndOfDay(values.closesOn),
  };
}
