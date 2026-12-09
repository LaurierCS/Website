// Feedback key helpers use Web Crypto in Deno and Node, with no runtime-specific imports.
import { describe, expect, it } from 'vitest';
import { hashFeedbackKey, newFeedbackKey } from '../../../../supabase/functions/checkin/feedback-key.ts';

describe('feedback key helpers', () => {
  it('makes an unpadded base64url key from 32 random bytes', () => {
    const key = newFeedbackKey();

    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('hashes a key as lowercase SHA-256 hex', async () => {
    expect(await hashFeedbackKey('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
