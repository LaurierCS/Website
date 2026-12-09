// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heroEndpoint, readDesktopLink, sendStroke, sendVote } from '../../src/lib/hero-api';

const ENDPOINT = 'https://example.supabase.co/functions/v1/hero';
const OPTION = '1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b';

/** Makes the next fetch answer `body` with `status`, and returns the mock to see what was sent. */
function answer(status: number, body: unknown) {
  const fetchMock = vi.fn(
    async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The JSON body the mock was sent. */
function sentBody(fetchMock: ReturnType<typeof answer>): unknown {
  const init: RequestInit | undefined = fetchMock.mock.calls[0]?.[1];
  return JSON.parse(String(init?.body));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('heroEndpoint', () => {
  it("is the project's hero function", () => {
    expect(heroEndpoint('https://example.supabase.co')).toBe(ENDPOINT);
  });
});

describe('readDesktopLink', () => {
  it('reads where to send and listen from the markup, and throws when the markup lacks it', () => {
    const section = document.createElement('section');
    section.dataset.endpoint = ENDPOINT;
    section.dataset.supabaseUrl = 'https://example.supabase.co';
    section.dataset.anonKey = 'anon-key';
    expect(readDesktopLink(section)).toEqual({
      endpoint: ENDPOINT,
      supabaseUrl: 'https://example.supabase.co',
      anonKey: 'anon-key',
    });
    expect(() => readDesktopLink(document.createElement('section'))).toThrow(/data-endpoint/);
  });
});

describe('sendVote', () => {
  it("sends the option and gives back the function's answer", async () => {
    const fetchMock = answer(200, { result: 'saved' });
    expect(await sendVote(ENDPOINT, OPTION)).toBe('saved');
    expect(fetchMock.mock.calls[0]?.[0]).toBe(ENDPOINT);
    expect(sentBody(fetchMock)).toEqual({ action: 'vote', optionId: OPTION });
  });

  it('reads slow down from a 429, and a closed poll', async () => {
    answer(429, { result: 'slow_down' });
    expect(await sendVote(ENDPOINT, OPTION)).toBe('slow_down');
    answer(200, { result: 'closed' });
    expect(await sendVote(ENDPOINT, OPTION)).toBe('closed');
  });

  it('fails on an outage, an answer it does not know, or no connection', async () => {
    answer(503, { error: 'unavailable' });
    expect(await sendVote(ENDPOINT, OPTION)).toBe('failed');
    answer(200, { result: 'maybe' });
    expect(await sendVote(ENDPOINT, OPTION)).toBe('failed');
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))));
    expect(await sendVote(ENDPOINT, OPTION)).toBe('failed');
  });
});

describe('sendStroke', () => {
  it('sends the points as [x, y] pairs', async () => {
    const fetchMock = answer(200, { result: 'saved' });
    const outcome = await sendStroke(ENDPOINT, { tool: 'brush', color: 'pink', size: 6, points: [10, 20, 30, 40] });
    expect(outcome).toBe('saved');
    expect(sentBody(fetchMock)).toEqual({
      action: 'draw',
      tool: 'brush',
      color: 'pink',
      size: 6,
      points: [
        [10, 20],
        [30, 40],
      ],
    });
  });

  it('reads drawing being off, and fails on anything else', async () => {
    answer(200, { result: 'drawing_off' });
    expect(await sendStroke(ENDPOINT, { tool: 'eraser', color: null, size: 16, points: [1, 2] })).toBe('drawing_off');
    answer(500, {});
    expect(await sendStroke(ENDPOINT, { tool: 'eraser', color: null, size: 16, points: [1, 2] })).toBe('failed');
  });
});
