/**
 * The page around a CSV import: its heading with the way back to the list, and the lists the file is checked
 * against, loading or failed, before the import itself shows. Each list's import page gives its own queries and
 * its `CsvImport`.
 */
import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { messageFor } from '../../lib/server/errors';
import { Button } from './Button';
import { FormPageHeading } from './FormPageHeading';
import { StateBlock } from './StateBlock';

/** What the page needs to know about each list the file is checked against. */
type Loaded = Readonly<{ isPending: boolean; error: Error | null; refetch: () => Promise<unknown> }>;

type CsvImportPageProps = {
  title: string;
  /** The list's page and name, for the way back. */
  back: Readonly<{ to: string; section: string }>;
  /** What is loading, for screen readers: "Loading the events". */
  loadingLabel: string;
  /** Every list the file is checked against. The import shows once they've all loaded. */
  queries: readonly Loaded[];
  /** The import, given once every list has loaded. */
  children: ReactNode;
};

export function CsvImportPage({ title, back, loadingLabel, queries, children }: CsvImportPageProps) {
  return (
    <main
      // Wider than the other pages, so there is room for the print order beside the items.
      className="mx-auto max-w-7xl px-4 py-10 sm:px-8"
    >
      <FormPageHeading title={title} back={back} />
      <div className="mt-8">
        <Loading label={loadingLabel} queries={queries}>
          {children}
        </Loading>
      </div>
    </main>
  );
}

function Loading({ label, queries, children }: Readonly<{ label: string; queries: readonly Loaded[]; children: ReactNode }>) {
  const failed = queries.find((query) => query.error !== null);
  if (failed?.error) {
    return (
      <StateBlock
        tone="failed"
        mascot="doug"
        title={messageFor(failed.error)}
        body="The file is checked against what's saved, so that needs to load first. Nothing was changed."
        action={
          <Button
            variant="primary"
            size="small"
            icon={<RotateCw aria-hidden="true" className="size-4" />}
            onClick={() => {
              for (const query of queries) if (query.error) void query.refetch();
            }}
          >
            Try again
          </Button>
        }
      />
    );
  }
  if (queries.some((query) => query.isPending)) {
    return <div role="status" aria-label={label} className="h-48 animate-pulse rounded-card bg-card motion-reduce:animate-none" />;
  }
  return children;
}
