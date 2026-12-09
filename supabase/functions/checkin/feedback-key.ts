/** Creates and hashes feedback keys shared by Deno and Vitest through the Web Crypto API. */

/** 32 random bytes provide enough entropy that the database can store a plain hash without a secret. */
export function newFeedbackKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const base64 = btoa(String.fromCharCode(...bytes));
  return base64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** A random key needs no HMAC secret; SHA-256 lets the database compare it without storing the key itself. */
export async function hashFeedbackKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
