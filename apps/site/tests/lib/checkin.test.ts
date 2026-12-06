import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkedInTime,
  checkinEndpoint,
  codeFromLink,
  guestListWhen,
  isCodeShaped,
  isUsername,
  opensAtText,
  parseCheckinStatus,
  readRemembered,
  rememberedLine,
  REMEMBERED_KEY,
  submitCheckin,
  writeRemembered,
} from '../../src/lib/checkin';

const SAM = { code: 'KQRT', firstName: 'Sam', lastName: 'Rivera', username: 'rive1234', domain: 'mylaurier.ca', source: 'qr' } as const;
const ENDPOINT = 'https://lcs.supabase.co/functions/v1/checkin';
const GAME_NIGHT = {
  title: 'Game Night',
  date: '2026-12-05',
  format: 'in_person',
  buildingCode: 'BA',
  room: '201',
  attendance: 41,
} as const;

/** A storage like the browser's, kept in a map. */
function memoryStorage(initial: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(initial));
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isUsername', () => {
  it('takes 4 letters and 4 numbers on mylaurier.ca, in any case', () => {
    expect(isUsername('mylaurier.ca', 'smit1234')).toBe(true);
    expect(isUsername('mylaurier.ca', ' SMIT1234 ')).toBe(true);
    expect(isUsername('mylaurier.ca', 'jsmith')).toBe(false);
  });

  it('takes letters, numbers and dots on wlu.ca', () => {
    expect(isUsername('wlu.ca', 'j.smith')).toBe(true);
    expect(isUsername('wlu.ca', 'j smith')).toBe(false);
  });
});

describe('codeFromLink', () => {
  it("reads the QR code's code in capitals", () => {
    expect(codeFromLink('kqrt')).toBe('KQRT');
  });

  it.each([null, '', 'KQR', 'KQRTS', 'KQ1T'])('has no code for %j', (value) => {
    expect(codeFromLink(value)).toBeNull();
  });
});

describe('isCodeShaped', () => {
  it('is 4 letters in any case', () => {
    expect(isCodeShaped(' kqrt ')).toBe(true);
    expect(isCodeShaped('KQR')).toBe(false);
  });
});

describe('checkinEndpoint', () => {
  it("is the function's address on the Supabase project", () => {
    expect(checkinEndpoint('https://lcs.supabase.co')).toBe(ENDPOINT);
  });
});

describe('parseCheckinStatus', () => {
  it('reads open and closed', () => {
    expect(parseCheckinStatus({ state: 'open', event: GAME_NIGHT })).toEqual({ state: 'open', event: GAME_NIGHT });
    expect(parseCheckinStatus({ state: 'closed', next: null })).toEqual({ state: 'closed', next: null });
  });

  it("reads the next event's slug, and none when it has none or the function doesn't send one", () => {
    const next = { title: 'Game Night', opensAt: '2026-12-10T22:45:00Z' };

    expect(parseCheckinStatus({ state: 'closed', next: { ...next, slug: 'game-night' } })).toEqual({
      state: 'closed',
      next: { ...next, slug: 'game-night' },
    });
    expect(parseCheckinStatus({ state: 'closed', next: { ...next, slug: null } })).toMatchObject({ next: { slug: null } });
    expect(parseCheckinStatus({ state: 'closed', next })).toMatchObject({ next: { slug: null } });
  });

  it('refuses anything else', () => {
    expect(parseCheckinStatus({ state: 'open', event: { title: 'Game Night' } })).toBeNull();
    expect(parseCheckinStatus({ state: 'closed', next: { title: 'Game Night', opensAt: 'tomorrow' } })).toBeNull();
  });
});

describe('submitCheckin', () => {
  function answer(status: number, body: unknown) {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal('fetch', fetch);
    return fetch;
  }

  it('sends the check-in and reads their line on the list', async () => {
    const onList = { result: 'saved', listNumber: 42, checkedInAt: '2026-12-11T00:02:00+00:00' };
    const fetch = answer(200, onList);

    expect(await submitCheckin(ENDPOINT, SAM)).toEqual(onList);
    expect(fetch).toHaveBeenCalledWith(ENDPOINT, expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toEqual({ action: 'submit', ...SAM });
  });

  it("reads a Google Form's address", async () => {
    answer(200, { result: 'redirect', url: 'https://forms.gle/abc' });

    expect(await submitCheckin(ENDPOINT, SAM)).toEqual({ result: 'redirect', url: 'https://forms.gle/abc' });
  });

  it('reads slow down from its 429', async () => {
    answer(429, { result: 'slow_down' });

    expect(await submitCheckin(ENDPOINT, SAM)).toEqual({ result: 'slow_down' });
  });

  it.each([
    ['an outage', 503, { error: 'unavailable' }],
    ['refused input', 400, { error: 'invalid_input' }],
    ['an answer it does not know', 200, { result: 'maybe' }],
    ['saved without their line', 200, { result: 'saved' }],
    ['a form that is not https', 200, { result: 'redirect', url: 'javascript:alert(1)' }],
  ])('fails on %s', async (_, status, body) => {
    answer(status, body);

    expect(await submitCheckin(ENDPOINT, SAM)).toEqual({ result: 'failed' });
  });

  it('fails when the network does', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));

    expect(await submitCheckin(ENDPOINT, SAM)).toEqual({ result: 'failed' });
  });
});

describe('guestListWhen', () => {
  it("says the event's day and place", () => {
    expect(guestListWhen(GAME_NIGHT)).toBe('Sat, Dec 5 · BA201');
    expect(guestListWhen({ ...GAME_NIGHT, format: 'online' })).toBe('Sat, Dec 5 · Online');
  });

  it('says just the day when the place is not set yet', () => {
    expect(guestListWhen({ ...GAME_NIGHT, buildingCode: null, room: null })).toBe('Sat, Dec 5');
  });
});

describe('checkedInTime', () => {
  it('is the time in Toronto', () => {
    expect(checkedInTime('2026-12-11T00:02:00Z')).toBe('7:02 PM');
  });
});

describe('opensAtText', () => {
  const evening = new Date('2026-12-10T20:00:00Z'); // 3pm Thursday in Toronto

  it('gives just the time when check-in opens later today in Toronto', () => {
    expect(opensAtText('2026-12-10T23:45:00Z', evening)).toEqual({ today: true, text: '6:45 PM' });
  });

  it('gives the day too when it opens on another day', () => {
    expect(opensAtText('2026-12-17T23:45:00+00:00', evening)).toEqual({
      today: false,
      text: 'Thursday 17 December at 6:45 PM',
    });
  });
});

describe('remembering details', () => {
  const DETAILS = { firstName: 'Sam', lastName: 'Rivera', username: 'rive1234', domain: 'wlu.ca' } as const;

  it('remembers and forgets them', () => {
    const storage = memoryStorage();

    writeRemembered(storage, DETAILS);
    expect(readRemembered(storage)).toEqual(DETAILS);
    writeRemembered(storage, null);
    expect(readRemembered(storage)).toBeNull();
  });

  it('ignores something it can not read', () => {
    expect(readRemembered(memoryStorage({ [REMEMBERED_KEY]: '{not json' }))).toBeNull();
    expect(readRemembered(memoryStorage({ [REMEMBERED_KEY]: JSON.stringify({ ...DETAILS, domain: 'gmail.com' }) }))).toBeNull();
    expect(readRemembered(null)).toBeNull();
  });

  it('carries on when the browser refuses storage', () => {
    const refusing = { ...memoryStorage(), setItem: () => { throw new Error('QuotaExceededError'); } };

    expect(() => writeRemembered(refusing, DETAILS)).not.toThrow();
  });

  it('remembers their line on the list with them', () => {
    const storage = memoryStorage();
    const onList = { title: 'Game Night', date: '2026-12-05', listNumber: 4, checkedInAt: '2026-12-06T00:02:00Z' };

    writeRemembered(storage, { ...DETAILS, onList });

    expect(readRemembered(storage)).toEqual({ ...DETAILS, onList });
  });
});

describe('their line on the list, from this device', () => {
  const DETAILS = { firstName: 'Sam', lastName: 'Rivera', username: 'rive1234', domain: 'wlu.ca' } as const;
  const onList = { title: 'Game Night', date: '2026-12-05', listNumber: 4, checkedInAt: '2026-12-06T00:02:00Z' };

  it('is there for the event they checked in to', () => {
    expect(rememberedLine({ ...DETAILS, onList }, { title: 'Game Night', date: '2026-12-05' })).toEqual(onList);
  });

  it('is not there for another event, or an event of the same name on another day', () => {
    expect(rememberedLine({ ...DETAILS, onList }, { title: 'Hack Night', date: '2026-12-05' })).toBeNull();
    expect(rememberedLine({ ...DETAILS, onList }, { title: 'Game Night', date: '2026-12-12' })).toBeNull();
  });

  it('is not there when only their details are remembered, or nothing is', () => {
    expect(rememberedLine(DETAILS, { title: 'Game Night', date: '2026-12-05' })).toBeNull();
    expect(rememberedLine(null, { title: 'Game Night', date: '2026-12-05' })).toBeNull();
  });
});
