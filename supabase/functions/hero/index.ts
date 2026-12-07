/**
 * hero: what visitors do on the home page's hero, the LCS desktop. The page calls it with `{ action: 'vote', ... }`
 * to vote in the open poll, and `{ action: 'draw', ... }` to add a stroke to the Paint board; `handler.ts` says
 * what each answers. Everything visitors only read (the poll, its votes, the board) comes straight from the
 * tables, live through Realtime, so it never goes through here.
 *
 * Deploy with `--no-verify-jwt`: the page's visitors aren't signed in. The service role key is only used here,
 * and only for the four `hero_*` functions in `v2` (step 25).
 *
 * Secrets: HERO_HASH_KEY (any long random string), the key for hashing visitors' IPs, so the rate limits never
 * store an IP. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders, hashIp } from '../_shared/visitors.ts';
import { handleHero } from './handler.ts';
import { supabaseStore } from './store.ts';

type Config = Readonly<{ supabaseUrl: string; serviceRoleKey: string; hashKey: string }>;

function readConfig(): Config {
  const read = (name: string): string => {
    const value = Deno.env.get(name);
    if (!value) throw new Error(`hero is missing the ${name} secret.`);
    return value;
  };
  return {
    supabaseUrl: read('SUPABASE_URL'),
    serviceRoleKey: read('SUPABASE_SERVICE_ROLE_KEY'),
    hashKey: read('HERO_HASH_KEY'),
  };
}

Deno.serve(async (request) => {
  const cors = corsHeaders(request);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  // A missing secret is our setup problem: answer like an outage, with CORS headers so the page can quietly keep
  // what the visitor did on screen instead of hitting a CORS error; the log names the secret.
  let config: Config;
  try {
    config = readConfig();
  } catch (error) {
    console.error('hero.misconfigured', { reason: error instanceof Error ? error.message : 'unknown' });
    return json({ error: 'unavailable' }, 503);
  }

  const supabase = createClient(config.supabaseUrl, config.serviceRoleKey, { auth: { persistSession: false } });
  const store = supabaseStore((fn, args) => supabase.schema('v2').rpc(fn, args));
  const body = await request.json().catch(() => null);

  try {
    const reply = await handleHero(body, await hashIp(request, config.hashKey), store);
    return json(reply.body, reply.status);
  } catch (error) {
    // Only what the database said, never the visitor's IP.
    console.error('hero.store_failed', { reason: error instanceof Error ? error.message : 'unknown' });
    return json({ error: 'unavailable' }, 503);
  }
});
