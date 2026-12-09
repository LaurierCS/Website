/**
 * Each game's best score, kept on this device only: there is no leaderboard, so nothing is sent anywhere. A score
 * that can't be read (storage blocked, or something else wrote the key) counts as no score yet.
 */
import { z } from 'zod';
import { GAME_IDS, type GameId } from './game';

const KEY = 'lcs-arcade-best';

const BestSchema = z.partialRecord(z.enum(GAME_IDS), z.number().int().nonnegative());
export type BestScores = z.infer<typeof BestSchema>;

/** Every game's best on this device, leaving out any that can't be read. */
export function readBest(storage: Storage | null): BestScores {
  const raw = storage?.getItem(KEY);
  if (!raw) return {};
  try {
    const parsed = BestSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** Keeps `score` as `game`'s best when it beats the one kept, and says whether it did. */
export function keepBest(storage: Storage | null, game: GameId, score: number): boolean {
  const best = readBest(storage);
  const whole = Math.floor(score);
  if (whole <= (best[game] ?? 0)) return false;
  try {
    storage?.setItem(KEY, JSON.stringify({ ...best, [game]: whole }));
  } catch {
    // Storage full or blocked: the best just isn't kept, and the game goes on.
  }
  return true;
}

/** A score the way the arcade shows it: five digits, like an arcade machine's. */
export function scoreText(score: number): string {
  return String(Math.floor(score)).padStart(5, '0');
}
