/**
 * Reading, adding, changing, reordering and deleting event documents in Supabase v2. A document is a file in the
 * `event-media` bucket or a link. Rows are checked and turned into `EventDocument`s here, once, so pages get
 * typed data.
 */
import { z } from 'zod';
import type { Database } from '../../types/database.types';
import {
  type DocumentChange,
  type DocumentFields,
  type EventDocument,
  EventDocumentSchema,
} from '../../types/event-document';
import { IMPORT_FAILED } from '../csv/csv-import';
import { UnavailableError } from '../server/errors';
import { BUCKETS, publicUrl, removeImage, uploadImage } from '../server/storage';
import { getSupabase } from '../server/supabase';
import type { CheckedImage } from '../ui/images';

type DocumentRow = Pick<
  Database['v2']['Tables']['event_documents']['Row'],
  'id' | 'event_id' | 'title' | 'kind' | 'path' | 'url' | 'sort_order'
>;

const COLUMNS = 'id, event_id, title, kind, path, url, sort_order';

const v2 = () => getSupabase().schema('v2');

/**
 * Saves new titles and places for documents that already exist, all or nothing.
 * @throws UnavailableError when a document is missing, the import is refused or Supabase can't be reached.
 */
export async function importDocuments(changes: readonly DocumentChange[]): Promise<void> {
  const { error } = await v2().rpc('import_event_documents', {
    changed_rows: changes.map(({ id, title, sortOrder }) => ({ id, title, sort_order: sortOrder })),
  });
  if (error) throw new UnavailableError(IMPORT_FAILED, { cause: error });
}

/**
 * All documents for an event, in order. Empty when there are none. A row that doesn't fit `EventDocument` is
 * left out and logged, so one bad row can't hide every other document.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function listDocuments(eventId: string): Promise<readonly EventDocument[]> {
  if (!z.uuid().safeParse(eventId).success) return [];
  const { data, error } = await v2().from('event_documents').select(COLUMNS).eq('event_id', eventId).order('sort_order');
  if (error) throw new UnavailableError('Documents could not be loaded.', { cause: error });
  return data.flatMap((row) => toEventDocument(row) ?? []);
}

/**
 * One document by id, or null when there is no such document (including an id that isn't a valid id at all).
 * @throws UnavailableError when Supabase cannot be reached, or the saved document has data the admin can't read.
 */
export async function getDocument(id: string): Promise<EventDocument | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await v2().from('event_documents').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw new UnavailableError('This document could not be loaded.', { cause: error });
  if (!data) return null;
  const document = toEventDocument(data);
  if (!document) throw new UnavailableError("This document has saved data the admin can't read. It needs fixing in Supabase.");
  return document;
}

/**
 * Adds a file to an event's documents, last in the list, uploading it to `event-media/<event_id>/docs/`. The file
 * is removed again if the row can't be saved.
 * @throws UnavailableError when the upload or the row could not be saved.
 */
export async function addFileDocument(eventId: string, fields: DocumentFields, file: CheckedImage): Promise<void> {
  const path = await uploadImage(BUCKETS.events, file, `${eventId}/docs`);
  try {
    await insertDocument(eventId, fields, { path });
  } catch (cause) {
    await removeImage(BUCKETS.events, path);
    throw cause;
  }
}

/**
 * Adds a link to an event's documents, last in the list. `url` is a checked https link (`DocumentLinkSchema`).
 * @throws UnavailableError when it could not be saved.
 */
export async function addLinkDocument(eventId: string, fields: DocumentFields, url: string): Promise<void> {
  await insertDocument(eventId, fields, { url });
}

/**
 * Saves a document's title and kind, and for a link its address.
 * @throws UnavailableError when it could not be saved (Supabase down, the document is gone, or the update was refused).
 */
export async function updateDocument(document: EventDocument, changes: Partial<DocumentFields & { url: string }>): Promise<void> {
  const { data, error } = await v2()
    .from('event_documents')
    .update({
      title: changes.title?.trim(),
      kind: changes.kind,
      url: document.source.type === 'link' ? changes.url : undefined,
    })
    .eq('id', document.id)
    .select('id');
  if (error || data.length === 0) throw new UnavailableError("Your changes couldn't be saved.", { cause: error });
}

/**
 * Deletes a document, then its file in storage when it is a file.
 * @throws UnavailableError when the document could not be deleted (Supabase down, or the delete was refused).
 */
export async function deleteDocument(document: EventDocument): Promise<void> {
  const { data, error } = await v2().from('event_documents').delete().eq('id', document.id).select('id');
  if (error || data.length === 0) throw new UnavailableError("The document couldn't be deleted.", { cause: error });
  if (document.source.type === 'file') await removeImage(BUCKETS.events, document.source.path);
}

/**
 * Saves the documents' order as given: the first is shown first.
 * @throws UnavailableError when the order could not be saved.
 */
export async function reorderDocuments(documents: readonly EventDocument[]): Promise<void> {
  for (const [index, document] of documents.entries()) {
    const { error } = await v2().from('event_documents').update({ sort_order: index }).eq('id', document.id);
    if (error) throw new UnavailableError("The documents couldn't be reordered.", { cause: error });
  }
}

/** Inserts one document after the event's others. */
async function insertDocument(eventId: string, fields: DocumentFields, source: { path: string } | { url: string }): Promise<void> {
  const failure = "The document couldn't be saved.";
  const { data, error } = await v2()
    .from('event_documents')
    .select('sort_order')
    .eq('event_id', eventId)
    .order('sort_order', { ascending: false })
    .limit(1);
  if (error) throw new UnavailableError(failure, { cause: error });
  const last = data[0];
  const next = last ? last.sort_order + 1 : 0;
  const { error: insertError } = await v2()
    .from('event_documents')
    .insert({ event_id: eventId, title: fields.title.trim(), kind: fields.kind, sort_order: next, ...source });
  if (insertError) throw new UnavailableError(failure, { cause: insertError });
}

function toEventDocument(row: DocumentRow): EventDocument | null {
  const source = row.path !== null ? { type: 'file', path: row.path, url: publicUrl(BUCKETS.events, row.path) } : { type: 'link', url: row.url };
  const parsed = EventDocumentSchema.safeParse({
    id: row.id,
    eventId: row.event_id,
    title: row.title,
    kind: row.kind,
    source,
    sortOrder: row.sort_order,
  });
  if (parsed.success) return parsed.data;
  console.warn('event_documents.row_skipped', { id: row.id, problems: parsed.error.issues.map((issue) => issue.path.join('.')) });
  return null;
}
