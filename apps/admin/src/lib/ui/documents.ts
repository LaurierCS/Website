/**
 * Which files an event's resources accept, checked once when a file is chosen: PDFs and PowerPoint decks, the
 * same types and size the `event-media` bucket allows.
 */
import { type CheckedImage, fileSize } from './images';

const EXTENSIONS: ReadonlyMap<string, string> = new Map([
  ['application/pdf', 'pdf'],
  ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'pptx'],
]);
const MAX_MB = 20;

/** For a file input's `accept`. */
export const ACCEPTED_DOCUMENT_TYPES = [...EXTENSIONS.keys()].join(',');

/** The rules in words, for a hint. */
export const DOCUMENT_RULES = `PDF or PowerPoint (.pptx), up to ${MAX_MB} MB.`;

export type DocumentCheck = { kind: 'accepted'; file: CheckedImage } | { kind: 'rejected'; reason: string };

/** Whether a chosen file can be added as a resource, with the reason in plain words when it can't. */
export function checkDocument(file: File): DocumentCheck {
  const extension = EXTENSIONS.get(file.type);
  if (!extension) return { kind: 'rejected', reason: 'That file isn\'t a PDF or a PowerPoint deck. Choose a .pdf or .pptx.' };
  if (file.size > MAX_MB * 1024 * 1024) {
    return { kind: 'rejected', reason: `That file is ${fileSize(file)}. Files can be up to ${MAX_MB} MB.` };
  }
  return { kind: 'accepted', file: { file, extension } };
}
