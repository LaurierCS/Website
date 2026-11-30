/**
 * The form for adding a resource to an event: a title, what kind of thing it is, and a link or a file. The file
 * is checked on its own when it's chosen (`checkDocument`), like a picture, so only the link is checked here.
 */
import { z } from 'zod';
import { DOCUMENT_KINDS, DocumentLinkSchema, EventDocumentSchema } from '../../types/event-document';

export const RESOURCE_SOURCES = ['link', 'file'] as const;
export type ResourceSource = (typeof RESOURCE_SOURCES)[number];

export const ResourceFormSchema = z
  .object({
    title: EventDocumentSchema.shape.title,
    kind: z.enum(DOCUMENT_KINDS),
    source: z.enum(RESOURCE_SOURCES),
    url: z.string(),
  })
  .superRefine((values, context) => {
    if (values.source === 'link' && !DocumentLinkSchema.safeParse(values.url.trim()).success) {
      context.addIssue({ code: 'custom', path: ['url'], message: 'Paste the whole link, starting with https://.' });
    }
  });
export type ResourceFormValues = z.input<typeof ResourceFormSchema>;

export const EMPTY_RESOURCE_FORM: ResourceFormValues = { title: '', kind: 'slides', source: 'link', url: '' };
