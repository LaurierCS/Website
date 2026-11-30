/**
 * One of the extras under an event's form (topics, partners, resources, last time): a titled card that loads its
 * list and shows it once it's here. Loading and failing look the same in every panel, and a failure is never
 * shown as an empty list.
 */
import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { messageFor } from '../../lib/server/errors';
import { Button } from '../ui/Button';

type ExtraPanelProps<T> = {
  title: string;
  /** One line on what it's for and where the site shows it. */
  intro: string;
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
};

export function ExtraPanel<T>({ title, intro, query, children }: ExtraPanelProps<T>) {
  return (
    <section aria-label={title} className="rounded-card border border-line bg-slate px-5 pt-5 pb-6 sm:px-8">
      <h3 className="font-display text-xl font-extrabold tracking-wide text-white">{title}</h3>
      <p className="mt-1 mb-5 text-sm text-text-2">{intro}</p>
      <PanelBody query={query}>{children}</PanelBody>
    </section>
  );
}

function PanelBody<T>({ query, children }: Pick<ExtraPanelProps<T>, 'query' | 'children'>) {
  switch (query.status) {
    case 'pending':
      return <div role="status" aria-label="Loading" className="h-24 animate-pulse rounded-field bg-card motion-reduce:animate-none" />;
    case 'error':
      return (
        <div role="alert" className="rounded-field border-2 border-dashed border-danger-soft px-4 py-4">
          <p className="text-text-2">{messageFor(query.error)}</p>
          <Button variant="quiet" size="small" className="mt-3" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      );
    case 'success':
      return children(query.data);
  }
}
