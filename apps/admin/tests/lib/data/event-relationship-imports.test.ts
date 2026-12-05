/** Tests the Supabase calls and error handling for event relationship imports. */
import { importDocuments } from '../../../src/lib/data/event-documents';
import { importHosts } from '../../../src/lib/data/event-hosts';
import { importRelated } from '../../../src/lib/data/event-related';
import { importPhotoGuests } from '../../../src/lib/data/photos';
import { UnavailableError } from '../../../src/lib/server/errors';
import { getSupabase } from '../../../src/lib/server/supabase';
import { installV2Rpc } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

const host = { event_id: 'event', team_id: 'team', guest_id: null, sort_order: 0 };
const related = { event_id: 'event', related_id: 'related', sort_order: 1 };
const document = { id: 'document', title: 'Slides', sort_order: 2 };
const photoGuest = { photo_id: 'photo', guest_id: 'guest', sort_order: 3 };

it.each([
  ['import_event_hosts', () => importHosts([host]), { rows: [host] }],
  ['import_event_related', () => importRelated([related]), { rows: [related] }],
  ['import_event_documents', () => importDocuments([document]), {
    changed_rows: [document],
  }],
  ['import_photo_guests', () => importPhotoGuests([photoGuest]), { rows: [photoGuest] }],
] as const)('%s sends one v2 RPC and maps a refused import to UnavailableError', async (name, run, args) => {
  const rpc = installV2Rpc({ error: null });
  await run();
  expect(getSupabase().schema).toHaveBeenCalledWith('v2');
  expect(rpc).toHaveBeenCalledExactlyOnceWith(name, args);

  const cause = { code: '23503' };
  installV2Rpc({ error: cause });
  const result = run();
  await expect(result).rejects.toBeInstanceOf(UnavailableError);
  await expect(result).rejects.toMatchObject({ cause });
});
