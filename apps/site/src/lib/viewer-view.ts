/**
 * What Photos and Slides show: a file opened from a folder, at one of its pages. A deck (naomi.pptx) steps through
 * its own slides; a picture steps through its folder's other pictures, passing over any decks. The arrows stop at
 * either end rather than wrapping, so the count ("3 of 8") always means where you are.
 */

/** A folder's files by how many pages each has, in the folder's order. */
export type FolderPages = readonly number[];

/** The file open and the page of it on screen. */
export type Viewing = Readonly<{ file: number; page: number }>;

/** Where the viewer is, for the line under the picture: "Slide 3 of 12" for slides, "3 of 8" for pictures. */
export type ViewerPlace = Readonly<{ kind: 'slide' | 'picture'; at: number; of: number }>;

const isDeck = (pages: FolderPages, file: number) => (pages[file] ?? 0) > 1;

/** The files the viewer steps through from a picture: the folder's pictures, in order. */
const pictures = (pages: FolderPages) => pages.flatMap((count, file) => (count === 1 ? [file] : []));

/** `file` open at its first page, or null for a file the folder doesn't have. */
export function openFile(pages: FolderPages, file: number): Viewing | null {
  return (pages[file] ?? 0) < 1 ? null : { file, page: 0 };
}

/** One page or picture on (`by` 1) or back (`by` -1); at either end it stays put. */
export function step(viewing: Viewing, pages: FolderPages, by: 1 | -1): Viewing {
  if (isDeck(pages, viewing.file)) {
    const page = viewing.page + by;
    return page < 0 || page >= (pages[viewing.file] ?? 0) ? viewing : { file: viewing.file, page };
  }
  const set = pictures(pages);
  const file = set[set.indexOf(viewing.file) + by];
  return file === undefined ? viewing : { file, page: 0 };
}

/** Whether `step` by `by` would move, so the arrow that can't is turned off. */
export function canStep(viewing: Viewing, pages: FolderPages, by: 1 | -1): boolean {
  return step(viewing, pages, by) !== viewing;
}

/** Where the open file is among its slides or its folder's pictures. */
export function viewerPlace(viewing: Viewing, pages: FolderPages): ViewerPlace {
  if (isDeck(pages, viewing.file)) return { kind: 'slide', at: viewing.page + 1, of: pages[viewing.file] ?? 0 };
  const set = pictures(pages);
  return { kind: 'picture', at: set.indexOf(viewing.file) + 1, of: set.length };
}
