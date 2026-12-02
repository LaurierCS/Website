/** A row's cells as the lookup a format's `fromRow` reads them. */
export function cellsOf<Column extends string>(row: Readonly<Record<Column, string>>): (column: Column) => string {
  return (column) => row[column];
}

/** A CSV file's lines, without the UTF-8 mark at the start. */
export function lines(text: string): string[] {
  return text.slice(1).split('\r\n');
}
