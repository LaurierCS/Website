/**
 * Sending what visitors do on the home page's desktop to the `hero` Edge Function: a vote in the poll, or a stroke
 * drawn on the Paint board. The function checks and rate-limits both before anything is saved; visitors' browsers
 * never write to the tables themselves.
 */
import { z } from 'zod';
import { requiredData } from './dom';
import type { NewStroke } from './paint';

/**
 * Where the desktop's windows send and listen, handed to the browser in the page: the `hero` function's address,
 * and the Supabase project and its anon key for live updates. The anon key is public by design; it only reads.
 */
export type DesktopLink = Readonly<{ endpoint: string; supabaseUrl: string; anonKey: string }>;

/** The link as the desktop's markup carries it, on `element`: `data-endpoint`, `data-supabase-url`, `data-anon-key`. */
export function readDesktopLink(element: HTMLElement): DesktopLink {
  return {
    endpoint: requiredData(element, 'endpoint'),
    supabaseUrl: requiredData(element, 'supabaseUrl'),
    anonKey: requiredData(element, 'anonKey'),
  };
}

/** The Edge Function's address, from the Supabase project's (`https://<ref>.supabase.co`). */
export function heroEndpoint(supabaseUrl: string): string {
  return new URL('/functions/v1/hero', supabaseUrl).toString();
}

const VoteReplySchema = z.object({ result: z.enum(['saved', 'closed', 'unknown', 'slow_down']) });
const DrawReplySchema = z.object({ result: z.enum(['saved', 'drawing_off', 'slow_down']) });

/**
 * What happened to a vote: the function's answer (`closed` when the poll closed first, `unknown` when its option
 * is gone), or `failed` when it couldn't be reached or answered with something else.
 */
export type VoteOutcome = z.infer<typeof VoteReplySchema>['result'] | 'failed';

/** What happened to a stroke: the function's answer, or `failed`, as for a vote. */
export type DrawOutcome = z.infer<typeof DrawReplySchema>['result'] | 'failed';

/** Posts `body` and reads the answer with `schema`. Never throws: anything that goes wrong is `failed`. */
async function send<T extends string>(
  endpoint: string,
  body: Readonly<Record<string, unknown>>,
  schema: z.ZodType<{ result: T }>,
): Promise<T | 'failed'> {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    // 429 (slow down) carries its answer like a 200 does; anything else that isn't 200 is a failure.
    if (response.status !== 200 && response.status !== 429) return 'failed';
    const parsed = schema.safeParse(await response.json());
    return parsed.success ? parsed.data.result : 'failed';
  } catch {
    return 'failed';
  }
}

export function sendVote(endpoint: string, optionId: string): Promise<VoteOutcome> {
  return send(endpoint, { action: 'vote', optionId }, VoteReplySchema);
}

/** Sends a stroke, its points as the `[x, y]` pairs the function reads. */
export function sendStroke(endpoint: string, stroke: NewStroke): Promise<DrawOutcome> {
  const pairs: [number, number][] = [];
  for (let index = 0; index + 1 < stroke.points.length; index += 2) {
    pairs.push([stroke.points[index] ?? 0, stroke.points[index + 1] ?? 0]);
  }
  const { tool, color, size } = stroke;
  return send(endpoint, { action: 'draw', tool, color, size, points: pairs }, DrawReplySchema);
}
