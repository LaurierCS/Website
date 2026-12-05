/** Tests the Supabase calls and error handling for event relationship imports. */
import { importDocuments } from '../../../src/lib/data/event-documents';
import { importHosts } from '../../../src/lib/data/event-hosts';
import { importRelated } from '../../../src/lib/data/event-related';
import { importPhotoGuests } from '../../../src/lib/data/photos';
import { UnavailableError } from '../../../src/lib/server/errors';
import { getSupabase } from '../../../src/lib/server/supabase';
import { installV2Rpc } from '../server/supabase-v2-mock';

vi.mock('../../../src/lib/server/supabase');

it.each([
  [
    'import_event_hosts',
    () => importHosts([
      { eventId: 'event', kind: 'team', personId: 'team', sortOrder: 0 },
      { eventId: 'event', kind: 'guest', personId: 'guest', sortOrder: 1 },
    ]),
    { rows: [
      { event_id: 'event', team_id: 'team', guest_id: null, sort_order: 0 },
      { event_id: 'event', team_id: null, guest_id: 'guest', sort_order: 1 },
    ] },
  ],
  [
    'import_event_related',
    () => importRelated([{ eventId: 'event', relatedId: 'related', sortOrder: 1 }]),
    { rows: [{ event_id: 'event', related_id: 'related', sort_order: 1 }] },
  ],
  [
    'import_event_documents',
    () => importDocuments([{ id: 'document', title: 'Slides', sortOrder: 2 }]),
    { changed_rows: [{ id: 'document', title: 'Slides', sort_order: 2 }] },
  ],
  [
    'import_photo_guests',
    () => importPhotoGuests([{ photoId: 'photo', guestId: 'guest', sortOrder: 3 }]),
    { rows: [{ photo_id: 'photo', guest_id: 'guest', sort_order: 3 }] },
  ],
] as const)('%s sends one v2 RPC in database column names and maps a refusal to UnavailableError', async (
  name,
  run,
  args,
) => {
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
