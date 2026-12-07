/** Tests the new poll form's rules and the poll it starts. */
import { EMPTY_POLL_FORM, pollFormSchema, toNewPoll } from '../../../src/lib/form/poll-form';

const TODAY = '2026-12-06';
const schema = pollFormSchema(TODAY);

const VALUES = {
  question: '  What should the next workshop be? ',
  options: [{ label: ' Python ' }, { label: 'Rust' }, { label: 'Go' }],
  closesOn: '2026-12-19',
};

/** The messages the form shows, by field path. */
function problems(values: unknown): Record<string, string> {
  const result = schema.safeParse(values);
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), issue.message]));
}

describe('pollFormSchema', () => {
  it('takes a filled-in poll', () => {
    expect(problems(VALUES)).toEqual({});
  });

  it('starts empty, with two options', () => {
    expect(EMPTY_POLL_FORM.options).toHaveLength(2);
    expect(problems(EMPTY_POLL_FORM)).toEqual({
      question: 'Ask a question.',
      'options.0.label': 'Fill in this option, or remove it.',
      'options.1.label': 'Fill in this option, or remove it.',
      closesOn: 'Pick the day it closes.',
    });
  });

  it('refuses a question or an option that is too long', () => {
    expect(problems({ ...VALUES, question: 'q'.repeat(81) })).toEqual({
      question: 'Keep the question to 80 characters.',
    });
    expect(problems({ ...VALUES, options: [{ label: 'o'.repeat(41) }, { label: 'Rust' }] })).toEqual({
      'options.0.label': 'Keep each option to 40 characters.',
    });
  });

  it('points at the repeat when two options say the same thing, whatever the case or spaces', () => {
    expect(problems({ ...VALUES, options: [{ label: 'Rust' }, { label: 'Python' }, { label: ' rust ' }] })).toEqual({
      'options.2.label': 'Another option already says this.',
    });
  });

  it('takes today as the close day, and refuses a day before it', () => {
    expect(problems({ ...VALUES, closesOn: TODAY })).toEqual({});
    expect(problems({ ...VALUES, closesOn: '2026-12-05' })).toEqual({
      closesOn: "Pick today or a later day. A poll can't close in the past.",
    });
  });
});

describe('toNewPoll', () => {
  it('trims the words and closes at the end of the chosen day in Waterloo', () => {
    expect(toNewPoll(schema.parse(VALUES))).toEqual({
      question: 'What should the next workshop be?',
      options: ['Python', 'Rust', 'Go'],
      closesAt: '2026-12-20T04:59:00.000Z',
    });
  });
});
