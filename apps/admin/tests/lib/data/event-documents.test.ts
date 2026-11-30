import { UnavailableError } from '../../../src/lib/server/errors';
import {
  addFileDocument,
  addLinkDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  reorderDocuments,
  updateDocument,
} from '../../../src/lib/data/event-documents';
import type { CheckedImage } from '../../../src/lib/ui/images';
import { BUCKETS, removeImage, uploadImage } from '../../../src/lib/server/storage';
import { DocumentLinkSchema, type EventDocument } from '../../../src/types/event-document';
import { installV2Supabase, STORAGE_BASE } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');
vi.mock('../../../src/lib/server/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/lib/server/storage')>()),
  uploadImage: vi.fn(),
  removeImage: vi.fn(),
}));

const EVENT_ID = '0b6f9c2e-7a41-4d5b-8e3c-2f1a9b8c7d6e';
const FILE_ID = '1c7a0d3f-8b52-4e6c-9f4d-3a2b1c0d9e8f';
const LINK_ID = '2d8b1e4f-9c6a-4f7d-8e5b-0c1d2e3f4a5b';
const FILE_PATH = `${EVENT_ID}/docs/practice-final.pdf`;
const NEW_PATH = `${EVENT_ID}/docs/new.pdf`;
const SLIDES_URL = 'https://docs.google.com/presentation/d/abc';

const FILE_ROW = { id: FILE_ID, event_id: EVENT_ID, title: 'Practice final', kind: 'practice_exam', path: FILE_PATH, url: null, sort_order: 0 };
const LINK_ROW = { id: LINK_ID, event_id: EVENT_ID, title: 'Slides from last time', kind: 'slides', path: null, url: SLIDES_URL, sort_order: 1 };

const FILE_DOCUMENT: EventDocument = {
  id: FILE_ID,
  eventId: EVENT_ID,
  title: 'Practice final',
  kind: 'practice_exam',
  source: { type: 'file', path: FILE_PATH, url: `${STORAGE_BASE}/${BUCKETS.events}/${FILE_PATH}` },
  sortOrder: 0,
};
const LINK_DOCUMENT: EventDocument = {
  id: LINK_ID,
  eventId: EVENT_ID,
  title: 'Slides from last time',
  kind: 'slides',
  source: { type: 'link', url: SLIDES_URL },
  sortOrder: 1,
};

const FILE: CheckedImage = { file: new File(['x'], 'final.pdf', { type: 'application/pdf' }), extension: 'pdf' };
const SAVED = { data: [{ id: FILE_ID }], error: null };
const FAILED = { data: null, error: { message: 'boom' } };

/** The documents table as `insertDocument` uses it: read the last sort order, then insert. */
function tableForInsert(lastOrder: number | null, insertResult: { error: unknown } = { error: null }) {
  const insert = vi.fn().mockResolvedValue(insertResult);
  const limit = vi.fn().mockResolvedValue({ data: lastOrder === null ? [] : [{ sort_order: lastOrder }], error: null });
  const select = vi.fn(() => ({ eq: vi.fn(() => ({ order: vi.fn(() => ({ limit })) })) }));
  return { table: { insert, select }, insert };
}

beforeEach(() => {
  vi.mocked(uploadImage).mockResolvedValue(NEW_PATH);
});

describe('listDocuments', () => {
  it('reads files and links, in order', async () => {
    const order = vi.fn().mockResolvedValue({ data: [FILE_ROW, LINK_ROW], error: null });
    installV2Supabase({ event_documents: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })) } });

    expect(await listDocuments(EVENT_ID)).toEqual([FILE_DOCUMENT, LINK_DOCUMENT]);
  });

  it('leaves out a row with a kind the admin does not know', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const order = vi.fn().mockResolvedValue({ data: [{ ...LINK_ROW, kind: 'mixtape' }], error: null });
    installV2Supabase({ event_documents: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })) } });

    expect(await listDocuments(EVENT_ID)).toEqual([]);
    expect(warn).toHaveBeenCalledWith('event_documents.row_skipped', { id: LINK_ID, problems: ['kind'] });
  });

  it('returns nothing for an id that is not an id, without asking Supabase', async () => {
    const from = installV2Supabase({});

    expect(await listDocuments('not-a-uuid')).toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });

  it('reports a failed read as unavailable', async () => {
    const order = vi.fn().mockResolvedValue(FAILED);
    installV2Supabase({ event_documents: { select: vi.fn(() => ({ eq: vi.fn(() => ({ order })) })) } });

    await expect(listDocuments(EVENT_ID)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('getDocument', () => {
  it('returns a document by id, or null when there is none', async () => {
    const maybeSingle = vi.fn().mockResolvedValueOnce({ data: LINK_ROW, error: null }).mockResolvedValueOnce({ data: null, error: null });
    installV2Supabase({ event_documents: { select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) })) } });

    expect(await getDocument(LINK_ID)).toEqual(LINK_DOCUMENT);
    expect(await getDocument(LINK_ID)).toBeNull();
  });
});

describe('addFileDocument', () => {
  it('uploads the file and saves it last, with its kind', async () => {
    const { table, insert } = tableForInsert(1);
    installV2Supabase({ event_documents: table });

    await addFileDocument(EVENT_ID, { title: ' Practice final ', kind: 'practice_exam' }, FILE);

    expect(uploadImage).toHaveBeenCalledWith(BUCKETS.events, FILE, `${EVENT_ID}/docs`);
    expect(insert).toHaveBeenCalledWith({ event_id: EVENT_ID, title: 'Practice final', kind: 'practice_exam', sort_order: 2, path: NEW_PATH });
  });

  it('removes the uploaded file when the row cannot be saved', async () => {
    const { table } = tableForInsert(null, { error: { message: 'refused' } });
    installV2Supabase({ event_documents: table });

    await expect(addFileDocument(EVENT_ID, { title: 'Slides', kind: 'slides' }, FILE)).rejects.toBeInstanceOf(UnavailableError);
    expect(removeImage).toHaveBeenCalledWith(BUCKETS.events, NEW_PATH);
  });
});

describe('addLinkDocument', () => {
  it('saves a link first in an empty list, without touching storage', async () => {
    const { table, insert } = tableForInsert(null);
    installV2Supabase({ event_documents: table });

    await addLinkDocument(EVENT_ID, { title: 'Speakers on Navigator', kind: 'navigator' }, 'https://navigator.wlu.ca/event/1');

    expect(insert).toHaveBeenCalledWith({
      event_id: EVENT_ID,
      title: 'Speakers on Navigator',
      kind: 'navigator',
      sort_order: 0,
      url: 'https://navigator.wlu.ca/event/1',
    });
    expect(uploadImage).not.toHaveBeenCalled();
  });
});

describe('a document link', () => {
  it('must be https', () => {
    expect(DocumentLinkSchema.safeParse(SLIDES_URL).success).toBe(true);
    expect(DocumentLinkSchema.safeParse('http://example.com').success).toBe(false);
    expect(DocumentLinkSchema.safeParse('not a link').success).toBe(false);
  });
});

describe('updateDocument', () => {
  it('saves the title and kind, and a link its address', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ event_documents: { update } });

    await updateDocument(LINK_DOCUMENT, { title: 'Slides', kind: 'slides', url: 'https://example.com/slides' });

    expect(update).toHaveBeenCalledWith({ title: 'Slides', kind: 'slides', url: 'https://example.com/slides' });
  });

  it('never gives a file a link', async () => {
    const update = vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) }));
    installV2Supabase({ event_documents: { update } });

    await updateDocument(FILE_DOCUMENT, { url: 'https://example.com' });

    expect(update).toHaveBeenCalledWith({});
  });
});

describe('deleteDocument', () => {
  it('deletes a file and removes it from storage', async () => {
    installV2Supabase({ event_documents: { delete: vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) })) } });

    await deleteDocument(FILE_DOCUMENT);

    expect(removeImage).toHaveBeenCalledWith(BUCKETS.events, FILE_PATH);
  });

  it('deletes a link without touching storage', async () => {
    installV2Supabase({ event_documents: { delete: vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue(SAVED) })) })) } });

    await deleteDocument(LINK_DOCUMENT);

    expect(removeImage).not.toHaveBeenCalled();
  });

  it('reports a refused delete as unavailable', async () => {
    installV2Supabase({ event_documents: { delete: vi.fn(() => ({ eq: vi.fn(() => ({ select: vi.fn().mockResolvedValue({ data: [], error: null }) })) })) } });

    await expect(deleteDocument(LINK_DOCUMENT)).rejects.toBeInstanceOf(UnavailableError);
  });
});

describe('reorderDocuments', () => {
  it('saves each document at its place in the list', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    installV2Supabase({ event_documents: { update } });

    await reorderDocuments([LINK_DOCUMENT, FILE_DOCUMENT]);

    expect(update).toHaveBeenNthCalledWith(1, { sort_order: 0 });
    expect(eq).toHaveBeenNthCalledWith(1, 'id', LINK_ID);
    expect(update).toHaveBeenNthCalledWith(2, { sort_order: 1 });
    expect(eq).toHaveBeenNthCalledWith(2, 'id', FILE_ID);
  });
});
