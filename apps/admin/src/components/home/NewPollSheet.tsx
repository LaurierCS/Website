/**
 * Starting a poll, in a sheet: the question, 2 to 4 options and the day it closes. Starting it closes the poll
 * that is open now, so the sheet says so when there is one. If it can't be started it says why and stays open.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, X } from 'lucide-react';
import { useMemo } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useStartPoll } from '../../hooks/usePolls';
import { EMPTY_POLL_FORM, pollFormSchema, type PollFormValues, toNewPoll } from '../../lib/form/poll-form';
import { messageFor } from '../../lib/server/errors';
import { OPTIONS_MAX, OPTIONS_MIN, type Poll } from '../../types/poll';
import { Button } from '../ui/Button';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { Sheet } from '../ui/Sheet';

type NewPollSheetProps = {
  /** The poll open now, which starting this one closes; null when none is open. */
  replacing: Poll | null;
  /** Called once it has started. */
  onDone: () => void;
  onClose: () => void;
};

export function NewPollSheet({ replacing, onDone, onClose }: NewPollSheetProps) {
  const start = useStartPoll();
  // Today is read once, when the sheet opens, so the rule doesn't change under someone filling it in.
  const schema = useMemo(() => pollFormSchema(), []);
  const { register, handleSubmit, control, formState } = useForm<PollFormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_POLL_FORM,
  });
  const options = useFieldArray({ control, name: 'options' });

  const save = handleSubmit((values) => start.mutate(toNewPoll(values), { onSuccess: onDone }));

  return (
    <Sheet kicker="Home page" title="New poll" closeLabel="Cancel" onClose={onClose}>
      <form noValidate className="grid gap-5" onSubmit={(submit) => void save(submit)}>
        <FormField id="poll-question" label="Question" required error={formState.errors.question?.message}>
          {(input) => (
            <input
              {...input}
              {...register('question')}
              autoComplete="off"
              className={FIELD_INPUT}
              placeholder="What should the next workshop be?"
            />
          )}
        </FormField>

        {options.fields.map((field, index) => (
          <div key={field.id} className="flex items-end gap-2">
            <div className="flex-1">
              <FormField
                id={`poll-option-${index + 1}`}
                label={`Option ${index + 1}`}
                required={index < OPTIONS_MIN}
                error={formState.errors.options?.[index]?.label?.message}
              >
                {(input) => (
                  <input {...input} {...register(`options.${index}.label`)} autoComplete="off" className={FIELD_INPUT} />
                )}
              </FormField>
            </div>
            {index >= OPTIONS_MIN && (
              <button
                type="button"
                aria-label={`Remove option ${index + 1}`}
                onClick={() => options.remove(index)}
                className="mb-1 grid size-11 shrink-0 place-items-center rounded-full border-2 border-line transition-colors duration-(--dur-fast) hover:bg-card"
              >
                <X aria-hidden="true" className="size-4.5" />
              </button>
            )}
          </div>
        ))}

        {options.fields.length < OPTIONS_MAX && (
          <Button
            variant="quiet"
            size="small"
            icon={<Plus aria-hidden="true" className="size-4" strokeWidth={2.5} />}
            onClick={() => options.append({ label: '' })}
            className="w-fit"
          >
            Add an option
          </Button>
        )}

        <FormField
          id="poll-closes"
          label="Closes"
          required
          hint="It closes at the end of this day, Waterloo time."
          error={formState.errors.closesOn?.message}
        >
          {(input) => <input {...input} {...register('closesOn')} type="date" className={FIELD_INPUT} />}
        </FormField>

        <p className="text-sm text-text-2">
          {replacing
            ? `Starting it closes "${replacing.question}" and moves it to Past polls. A poll can't be changed once it starts.`
            : "A poll can't be changed once it starts."}
        </p>

        {start.isError && (
          <p role="alert" className="rounded-field bg-danger px-3 py-2 text-danger-ink">
            {`${messageFor(start.error)} Nothing was changed.`}
          </p>
        )}
        <Button type="submit" variant="primary" size="small" disabled={start.isPending} className="sm:w-fit">
          {start.isPending ? 'Starting…' : 'Start poll'}
        </Button>
      </form>
    </Sheet>
  );
}
