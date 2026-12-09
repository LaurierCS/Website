import { describe, expect, it } from 'vitest';
import {
  closesText,
  footerText,
  isOpenAt,
  PICK_KEY,
  rememberedPick,
  rememberPick,
  sharePercent,
  toOptionVotes,
  toPoll,
  totalVotes,
  votesText,
} from '../../src/lib/poll';

const POLL_ID = '7d1f6c1e-0b5a-4c8e-9a51-2f4a8f1e9b10';
const FIRST = '1b4e28ba-2fa1-4d3b-a3f5-ef19b5a7633b';
const SECOND = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b';

const ROW = {
  id: POLL_ID,
  question: 'What should the next workshop be?',
  closes_at: '2026-12-12T04:59:59.999+00:00',
  poll_options: [
    { id: SECOND, position: 2, label: 'Resume review', votes: 1 },
    { id: FIRST, position: 1, label: 'Git, the basics', votes: 3 },
  ],
};

/** A Storage that keeps items in memory, or throws on every call when `broken`. */
function memoryStorage(broken = false): Storage {
  const items = new Map<string, string>();
  const refuse = () => {
    throw new Error('storage is off');
  };
  return {
    get length() {
      return items.size;
    },
    clear: () => (broken ? refuse() : items.clear()),
    getItem: (key) => (broken ? refuse() : (items.get(key) ?? null)),
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => (broken ? refuse() : void items.delete(key)),
    setItem: (key, value) => (broken ? refuse() : void items.set(key, value)),
  };
}

describe('toPoll', () => {
  it('reads a poll with its options in order', () => {
    expect(toPoll(ROW)).toEqual({
      id: POLL_ID,
      question: 'What should the next workshop be?',
      closesAt: '2026-12-12T04:59:59.999+00:00',
      options: [
        { id: FIRST, position: 1, label: 'Git, the basics', votes: 3 },
        { id: SECOND, position: 2, label: 'Resume review', votes: 1 },
      ],
    });
  });

  it('refuses a poll with too few options, or without a close time', () => {
    expect(toPoll({ ...ROW, poll_options: ROW.poll_options.slice(0, 1) })).toBeNull();
    expect(toPoll({ ...ROW, closes_at: null })).toBeNull();
    expect(toPoll(null)).toBeNull();
  });
});

describe('toOptionVotes', () => {
  it('reads an option and its new count from a changed row, and nothing else', () => {
    expect(toOptionVotes({ id: FIRST, poll_id: POLL_ID, votes: 4, label: 'Git' })).toEqual({ id: FIRST, votes: 4 });
    expect(toOptionVotes({ id: FIRST, votes: -1 })).toBeNull();
    expect(toOptionVotes({ id: 'not-an-id', votes: 1 })).toBeNull();
  });
});

describe('isOpenAt', () => {
  it('is open until its close time, and closed from it', () => {
    const poll = { closesAt: '2026-12-12T05:00:00Z' };
    expect(isOpenAt(poll, new Date('2026-12-12T04:59:59Z'))).toBe(true);
    expect(isOpenAt(poll, new Date('2026-12-12T05:00:00Z'))).toBe(false);
  });
});

describe('shares and counts', () => {
  it('adds the votes up and gives each a whole percent, 0 before anyone votes', () => {
    expect(totalVotes([{ votes: 3 }, { votes: 1 }])).toBe(4);
    expect(sharePercent(3, 4)).toBe(75);
    expect(sharePercent(1, 3)).toBe(33);
    expect(sharePercent(0, 0)).toBe(0);
  });

  it('says one vote, or the count of votes', () => {
    expect(votesText(1)).toBe('1 vote');
    expect(votesText(0)).toBe('0 votes');
    expect(votesText(128)).toBe('128 votes');
  });
});

describe('closesText', () => {
  // Monday 7 December 2026, noon in Toronto.
  const now = new Date('2026-12-07T17:00:00Z');

  it('says today, tomorrow, the weekday within the week, then the date', () => {
    expect(closesText('2026-12-08T04:59:59Z', now)).toBe('closes today');
    expect(closesText('2026-12-09T04:59:59Z', now)).toBe('closes tomorrow');
    expect(closesText('2026-12-12T04:59:59Z', now)).toBe('closes Friday');
    expect(closesText('2026-12-15T04:59:59Z', now)).toBe('closes Dec 14');
  });

  it("goes by Toronto's day, not UTC's", () => {
    // 11pm Monday in Toronto is already Tuesday in UTC.
    expect(closesText('2026-12-08T04:00:00Z', now)).toBe('closes today');
  });
});

describe('footerText', () => {
  const words = { closed: 'closed' };
  const now = new Date('2026-12-07T17:00:00Z');
  const poll = { total: 128, closesAt: '2026-12-12T04:59:59Z' };

  it('says how many voted and when it closes, before a pick and after', () => {
    expect(footerText({ ...poll, stage: 'pick' }, words, now)).toBe('128 votes · closes Friday');
    expect(footerText({ ...poll, stage: 'voted' }, words, now)).toBe('128 votes · closes Friday');
  });

  it('says closed once the poll is', () => {
    expect(footerText({ ...poll, stage: 'closed' }, words, now)).toBe('128 votes · closed');
  });
});

describe('the pick this device made', () => {
  it("remembers the pick for its poll only, and a newer poll's pick replaces it", () => {
    const storage = memoryStorage();
    rememberPick(storage, { pollId: POLL_ID, optionId: FIRST });
    expect(rememberedPick(storage, POLL_ID)).toBe(FIRST);
    expect(rememberedPick(storage, 'another-poll')).toBeNull();

    rememberPick(storage, { pollId: 'another-poll', optionId: SECOND });
    expect(rememberedPick(storage, POLL_ID)).toBeNull();
  });

  it('forgets the pick', () => {
    const storage = memoryStorage();
    rememberPick(storage, { pollId: POLL_ID, optionId: FIRST });
    rememberPick(storage, null);
    expect(rememberedPick(storage, POLL_ID)).toBeNull();
  });

  it('reads nothing from storage it cannot use or understand', () => {
    expect(rememberedPick(null, POLL_ID)).toBeNull();
    expect(rememberedPick(memoryStorage(true), POLL_ID)).toBeNull();
    expect(() => rememberPick(memoryStorage(true), { pollId: POLL_ID, optionId: FIRST })).not.toThrow();

    const storage = memoryStorage();
    storage.setItem(PICK_KEY, 'not json');
    expect(rememberedPick(storage, POLL_ID)).toBeNull();
  });
});
