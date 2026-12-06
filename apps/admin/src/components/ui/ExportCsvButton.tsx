/**
 * "Export CSV" on a list page. It is off until the list has loaded, so it can't save an empty file because the
 * list failed or hadn't arrived yet.
 */
import { Download } from 'lucide-react';
import type { CsvFile } from '../../lib/csv/csv-formats';
import { downloadFile } from '../../lib/ui/download';
import { Button } from './Button';

type ExportCsvButtonProps = {
  /** Builds the file when pressed; null while there is nothing ready to export. */
  getFile: (() => CsvFile) | null;
  /** Says just "Export" where space is tight; screen readers still hear "Export CSV". */
  short?: boolean;
};

export function ExportCsvButton({ getFile, short = false }: ExportCsvButtonProps) {
  return (
    <Button
      variant="quiet"
      size="small"
      icon={<Download aria-hidden="true" className="size-4" />}
      disabled={getFile === null}
      onClick={() => getFile && downloadFile(getFile())}
    >
      {/* One piece of text, so the button's gap doesn't land inside "Export CSV". */}
      <span>
        Export <span className={short ? 'sr-only' : undefined}>CSV</span>
      </span>
    </Button>
  );
}
