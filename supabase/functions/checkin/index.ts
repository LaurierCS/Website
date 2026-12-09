/**
 * checkin: how students check in at lauriercs.org/checkin. It is the only thing that saves a check-in, so the
 * page never sees an event's code. It supports `status` and `submit` for check-in, then `feedback_status` and
 * `feedback` for a check-in's feedback key and response; `handler.ts` says what each action answers.
 *
 * Deploy with `--no-verify-jwt`: the page's visitors aren't signed in. The service role key is only used here,
 * and only for the check-in and feedback functions in `v2` (step 26).
 *
 * Secrets: CHECKIN_HASH_KEY (any long random string), the key for hashing visitors' IPs, so the rate limits never
 * store an IP. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleCheckin } from './handler.ts';
import { supabaseStore } from './store.ts';

// The site, its test copy, and the site running locally. Server-side calls (the page loading the status) send no
// Origin and need none.
const ALLOWED_ORIGINS = ['https://lauriercs.org', 'https://test.lauriercs.org', 'http://localhost:4321'];

type Config = Readonly<{ supabaseUrl: string; serviceRoleKey: string; hashKey: string }>;

function readConfig(): Config {
  const read = (name: string): string => {
    const value = Deno.env.get(name);
    if (!value) throw new Error(`checkin is missing the ${name} secret.`);
    return value;
  };
  return {
    supabaseUrl: read('SUPABASE_URL'),
    serviceRoleKey: read('SUPABASE_SERVICE_ROLE_KEY'),
    hashKey: read('CHECKIN_HASH_KEY'),
  };
}

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin');
  return {
    ...(origin && ALLOWED_ORIGINS.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

/** The visitor's IP as an HMAC with the secret key, in hex: the same IP always hashes the same, and can't be read. */
async function hashIp(request: Request, hashKey: string): Promise<string> {
  // Supabase puts the visitor's address first; everything after it is the proxies on the way.
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(hashKey), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(ip));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  const cors = corsHeaders(request);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // A missing secret is our setup problem: answer like an outage, with CORS headers so the page can say "try
  // again" instead of hitting a CORS error; the log names the secret.
  let config: Config;
  try {
    config = readConfig();
  } catch (error) {
    console.error('checkin.misconfigured', { reason: error instanceof Error ? error.message : 'unknown' });
    return json({ error: 'unavailable' }, 503);
  }

  const supabase = createClient(config.supabaseUrl, config.serviceRoleKey, { auth: { persistSession: false } });
  const store = supabaseStore((fn, args) => supabase.schema('v2').rpc(fn, args));
  const body = await request.json().catch(() => null);

  try {
    const reply = await handleCheckin(body, await hashIp(request, config.hashKey), store);
    return json(reply.body, reply.status);
  } catch (error) {
    // Never the visitor's details: only what the database said.
    console.error('checkin.store_failed', { reason: error instanceof Error ? error.message : 'unknown' });
    return json({ error: 'unavailable' }, 503);
  }
});
