/**
 * An event document as the admin works with it, matching the v2 `event_documents` table: a file in storage or a
 * link, with a kind that says what it is.
 */
import { z } from 'zod';

/** What a document is. The event's page groups and labels them by kind; the database only accepts these. */
export const DOCUMENT_KINDS = ['practice_exam', 'slides', 'recording', 'navigator', 'form', 'website', 'other'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** Where the document is: an uploaded file (its path in `event-media` and public address) or a link. */
export const DocumentSourceSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('file'), path: z.string().min(1), url: z.url() }),
  z.object({ type: z.literal('link'), url: z.url() }),
]);
export type DocumentSource = Readonly<z.infer<typeof DocumentSourceSchema>>;

export const EventDocumentSchema = z.object({
  id: z.uuid(),
  eventId: z.uuid(),
  title: z.string().trim().min(1, 'Give the document a title.'),
  kind: z.enum(DOCUMENT_KINDS),
  source: DocumentSourceSchema,
  sortOrder: z.number().int().nonnegative(),
});
export type EventDocument = Readonly<z.infer<typeof EventDocumentSchema>>;

/** What a documents CSV can change on a document that already exists: its title and its place in the list. */
export const DocumentChangeSchema = EventDocumentSchema.pick({ id: true, title: true, sortOrder: true });
export type DocumentChange = Readonly<z.infer<typeof DocumentChangeSchema>>;

/** What an exec fills in for any document. */
export type DocumentFields = Readonly<Pick<EventDocument, 'title' | 'kind'>>;

/** A link must be https, the only kind the database accepts. */
export const DocumentLinkSchema = z.url().refine((url) => url.startsWith('https://'), 'Use a link that starts with https://.');
