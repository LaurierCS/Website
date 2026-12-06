/**
 * Saving a file the admin made, like a CSV export or a check-in card, to the person's computer.
 */
import type { CsvFile } from '../csv/csv-formats';

/** Saves a CSV file through the browser's normal download, under its name. */
export function downloadFile(file: CsvFile): void {
  downloadBlob(new Blob([file.text], { type: 'text/csv;charset=utf-8' }), file.name);
}

/** Saves any made file, like a PNG, through the browser's normal download as `name`. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser has started the download by the next tick, so the file's temporary address can be freed then.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
