/**
 * An event's resources: slides, recordings, practice exams, forms and other links or files, listed on its page.
 * Each one is added or deleted straight away, and deleting asks first.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, Link2, Trash } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useAddDocument, useDeleteDocument, useEventDocuments } from '../../hooks/useEventDocuments';
import { EMPTY_RESOURCE_FORM, RESOURCE_SOURCES, ResourceFormSchema, type ResourceFormValues } from '../../lib/form/resource-form';
import { messageFor } from '../../lib/server/errors';
import { ACCEPTED_DOCUMENT_TYPES, checkDocument, DOCUMENT_RULES, type DocumentCheck } from '../../lib/ui/documents';
import { DOCUMENT_KINDS, type EventDocument } from '../../types/event-document';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { FIELD_INPUT } from '../ui/field-styles';
import { FormField } from '../ui/FormField';
import { Tag } from '../ui/Tag';
import { DOCUMENT_KIND_NAMES } from '../../lib/ui/event-labels';
import { ExtraPanel } from './ExtraPanel';

export function EventResourcesPanel({ eventId }: { eventId: string }) {
  const documents = useEventDocuments(eventId);
  return (
    <ExtraPanel title="Resources" intro="Slides, recordings, practice exams and links, shown on the event's page in this order." query={documents}>
      {(saved) => (
        <>
          {saved.length === 0 ? (
            <p className="mb-4 text-text-2">Nothing yet.</p>
          ) : (
            <ul className="mb-5 grid gap-2">
              {saved.map((document) => (
                <ResourceRow key={document.id} document={document} />
              ))}
            </ul>
          )}
          <AddResourceForm eventId={eventId} />
        </>
      )}
    </ExtraPanel>
  );
}

function ResourceRow({ document }: { document: EventDocument }) {
  const remove = useDeleteDocument(document);
  const [asking, setAsking] = useState(false);
  const Icon = document.source.type === 'file' ? FileText : Link2;
  return (
    <li className="flex items-center gap-3 rounded-field border-2 border-line bg-deep py-2 pr-2 pl-4">
      <Icon aria-hidden="true" className="size-5 shrink-0 text-muted" />
      <a href={document.source.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-bold text-white underline-offset-4 hover:underline">
        {document.title}
      </a>
      <Tag tone="muted">{DOCUMENT_KIND_NAMES[document.kind]}</Tag>
      <button
        type="button"
        aria-label={`Delete ${document.title}`}
        onClick={() => setAsking(true)}
        className="grid size-11 shrink-0 place-items-center rounded-full text-danger-soft transition-colors duration-150 hover:bg-slate"
      >
        <Trash aria-hidden="true" className="size-4.5" />
      </button>
      {asking && (
        <ConfirmDialog
          kind="delete"
          question={`Delete ${document.title}?`}
          detail={document.source.type === 'file' ? 'The file is deleted too.' : undefined}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          pending={remove.isPending}
          error={remove.isError ? messageFor(remove.error) : null}
          onConfirm={() => remove.mutate(undefined, { onSuccess: () => setAsking(false) })}
          onCancel={() => setAsking(false)}
        />
      )}
    </li>
  );
}

const SOURCE_NAMES = { link: 'A link', file: 'A file' } as const;

function AddResourceForm({ eventId }: { eventId: string }) {
  const add = useAddDocument(eventId);
  const { register, handleSubmit, formState, control, setValue, reset } = useForm({ resolver: zodResolver(ResourceFormSchema), defaultValues: EMPTY_RESOURCE_FORM });
  const [file, setFile] = useState<DocumentCheck | null>(null);
  const [fileMissing, setFileMissing] = useState(false);
  const source = useWatch({ control, name: 'source' });
  const { errors } = formState;

  function submit(values: ResourceFormValues) {
    const fields = { title: values.title, kind: values.kind };
    if (values.source === 'link') {
      add.mutate({ fields, url: values.url.trim() }, { onSuccess: () => reset() });
    } else if (file?.kind === 'accepted') {
      add.mutate({ fields, file: file.file }, { onSuccess: () => { reset(); setFile(null); } });
    } else {
      setFileMissing(true);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(submit)} aria-label="Add a resource" className="grid gap-4 rounded-field border-2 border-dashed border-line p-4">
      <div role="radiogroup" aria-label="Add" className="flex gap-2">
        {RESOURCE_SOURCES.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={source === option}
            onClick={() => setValue('source', option)}
            className="min-h-11 rounded-full border-2 border-line px-4 font-display font-bold text-text-2 transition-colors duration-150 hover:border-muted aria-checked:border-sky aria-checked:bg-sky aria-checked:text-blue-ink"
          >
            {SOURCE_NAMES[option]}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <FormField id="resource-title" label="Resource name" error={errors.title?.message}>
          {(input) => <input {...input} {...register('title')} className={FIELD_INPUT} placeholder="e.g. Practice final" />}
        </FormField>
        <FormField id="resource-kind" label="Kind">
          {(input) => (
            <select {...input} {...register('kind')} className={FIELD_INPUT}>
              {DOCUMENT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {DOCUMENT_KIND_NAMES[kind]}
                </option>
              ))}
            </select>
          )}
        </FormField>
      </div>
      {source === 'link' ? (
        <FormField id="resource-url" label="Link" error={errors.url?.message}>
          {(input) => <input {...input} {...register('url')} type="url" inputMode="url" className={FIELD_INPUT} placeholder="https://…" />}
        </FormField>
      ) : (
        <FormField
          id="resource-file"
          label="File"
          hint={DOCUMENT_RULES}
          error={file?.kind === 'rejected' ? file.reason : fileMissing ? 'Choose the file to add.' : undefined}
        >
          {(input) => (
            <input
              {...input}
              type="file"
              accept={ACCEPTED_DOCUMENT_TYPES}
              onChange={(event) => {
                const chosen = event.target.files?.[0];
                setFile(chosen ? checkDocument(chosen) : null);
                setFileMissing(false);
              }}
              className="block w-full text-text-2 file:mr-4 file:min-h-11 file:rounded-full file:border-2 file:border-line file:bg-transparent file:px-5 file:font-display file:font-bold file:text-white hover:file:bg-slate"
            />
          )}
        </FormField>
      )}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {add.isError && (
          <p role="alert" className="text-sm text-danger-soft">
            {messageFor(add.error)}
          </p>
        )}
        <Button type="submit" variant="quiet" size="small" disabled={add.isPending}>
          {add.isPending ? 'Adding…' : 'Add resource'}
        </Button>
      </div>
    </form>
  );
}
