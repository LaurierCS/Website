/**
 * How an upload is going: a count, then each file with its state, and why a file failed in words. Failed files
 * can be tried again together.
 */
import { RotateCw } from 'lucide-react';
import type { UploadItem, UploadStatus } from '../../hooks/usePhotos';
import { Button } from '../ui/Button';
import { Tag, type TagTone } from '../ui/Tag';

const STATUS_TAGS: Readonly<Record<UploadStatus, { tone: TagTone; label: string }>> = {
  waiting: { tone: 'pending', label: 'Waiting' },
  uploading: { tone: 'info', label: 'Uploading' },
  done: { tone: 'highlight', label: 'Saved' },
  failed: { tone: 'reminder', label: 'Failed' },
};

type UploadListProps = {
  items: readonly UploadItem[];
  /** Null while files are still uploading, so a retry can't start a second run. */
  onRetry: (() => void) | null;
};

export function UploadList({ items, onRetry }: UploadListProps) {
  const done = items.filter((item) => item.status === 'done').length;
  const failed = items.filter((item) => item.status === 'failed').length;

  return (
    <section aria-label="Upload progress" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Read out as it changes, so someone using a screen reader hears the batch move along. */}
        <p role="status" className="font-display text-xl font-bold">
          {`${done} of ${items.length} saved`}
          {failed > 0 && ` · ${failed} failed`}
        </p>
        {failed > 0 && onRetry && (
          <Button variant="quiet" size="small" icon={<RotateCw aria-hidden="true" className="size-4" />} onClick={onRetry}>
            Try the failed ones again
          </Button>
        )}
      </div>
      <ul className="grid gap-2">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-3 rounded-field bg-card px-4 py-3">
            <Tag tone={STATUS_TAGS[item.status].tone}>{STATUS_TAGS[item.status].label}</Tag>
            <span className="min-w-0 flex-1 truncate">{item.name}</span>
            {item.problem && <span className="w-full text-sm text-danger-soft">{item.problem}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
