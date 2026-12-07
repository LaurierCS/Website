/**
 * What the Edge Functions that public pages call have in common: which sites may call them from a browser, and
 * a visitor's IP hashed with a secret key, so rate limits never store an IP.
 */

// The site, its test copy, and the site running locally. Server-side calls send no Origin and need none.
const ALLOWED_ORIGINS = ['https://lauriercs.org', 'https://test.lauriercs.org', 'http://localhost:4321'];

/** CORS headers that let the site's pages POST JSON to the function, and no other site. */
export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin');
  return {
    ...(origin && ALLOWED_ORIGINS.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

/** The visitor's IP as an HMAC with the secret key, in hex: the same IP always hashes the same, and can't be read. */
export async function hashIp(request: Request, hashKey: string): Promise<string> {
  // Supabase puts the visitor's address first; everything after it is the proxies on the way.
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(hashKey), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(ip));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
