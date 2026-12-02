/**
 * How a list is written to a CSV file and read back from one: its file name, its columns, the cells for one item,
 * and one row's cells checked and turned back into what is saved. The columns are the database's own names, and
 * reading uses the same schemas as the forms, so a file can't save anything the form would refuse. Each list's
 * format is in its own file next to this one (`events-csv.ts`, `team-csv.ts`…); a new list is one more file.
 */
import type { z } from 'zod';
import { toCsv } from './csv';

/** One row read back: the fields to save, or what is wrong with it, in words an exec can act on. */
export type RowResult<Fields> =
  | Readonly<{ ok: true; fields: Fields }>
  | Readonly<{ ok: false; problems: readonly string[] }>;

export type CsvFormat<Column extends string, Item, Fields> = Readonly<{
  /** The start of the file name; the day is added, e.g. "lcs-events-2026-11-22.csv". */
  fileName: string;
  columns: readonly Column[];
  /** One item as text cells, one per column. Empty text means no value. */
  toRow: (item: Item) => Readonly<Record<Column, string>>;
  /**
   * One row checked by the form's rules and turned into the fields that are saved. `cell` reads the row's text
   * in a column; `saved` is the item the row's id points at, or null for a new row.
   */
  fromRow: (cell: (column: Column) => string, saved: Item | null) => RowResult<Fields>;
}>;

/** What writing a file needs: a format without its reading half. */
export type CsvExport<Column extends string, Item> = Pick<CsvFormat<Column, Item, unknown>, 'fileName' | 'columns' | 'toRow'>;

export type CsvFile = Readonly<{ name: string; text: string }>;

/** Keeps each format's column names as exact types, so `toRow` must fill in every column. */
export function csvFormat<const Column extends string, Item, Fields>(
  format: CsvFormat<Column, Item, Fields>,
): CsvFormat<Column, Item, Fields> {
  return format;
}

/**
 * The form schema's messages for a row. Some fields get words that fit a spreadsheet instead (`wording`), since
 * "Pick the day" makes sense next to a date picker but not in a CSV cell.
 */
export function problemsIn(error: z.ZodError, wording: Readonly<Record<string, string>>): string[] {
  return error.issues.map((issue) => wording[String(issue.path[0])] ?? issue.message);
}

/**
 * The code a cell names from a closed set, written either as the code itself or as the name the admin shows for
 * it, in any case: "meet_the_pros" and "Meet the Pros" are both `meet_the_pros`. Null when it names none of them.
 */
export function choiceIn<Code extends string>(
  text: string,
  codes: readonly Code[],
  names: Readonly<Record<Code, string>>,
): Code | null {
  const wanted = text.trim().toLowerCase();
  return codes.find((code) => code.toLowerCase() === wanted || names[code].toLowerCase() === wanted) ?? null;
}

/** The CSV file for a list of items, named for `today` (YYYY-MM-DD, the club's day). */
export function csvFile<Column extends string, Item>(format: CsvExport<Column, Item>, items: readonly Item[], today: string): CsvFile {
  const rows = items.map((item) => {
    const row = format.toRow(item);
    return format.columns.map((column) => row[column]);
  });
  return { name: `${format.fileName}-${today}.csv`, text: toCsv(format.columns, rows) };
}
