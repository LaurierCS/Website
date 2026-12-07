/**
 * The home page's LCS Paint board in Supabase v2: reading what is drawn, taking strokes off, and watching new ones
 * arrive live. Strokes are checked and turned into `Stroke`s here, once, so pages get typed data. Anyone can read
 * the board; only admins can take strokes off, through the database functions from step 25.
 */
import { type Board, type Stroke, StrokeSchema } from '../../types/doodle';
import { UnavailableError } from '../server/errors';
import { getSupabase } from '../server/supabase';

const COLUMNS = 'id, tool, color, size, points';

/** How many of the newest strokes the admin draws; older ones are still on the site's board and in the count. */
export const STROKES_SHOWN = 2000;

const v2 = () => getSupabase().schema('v2');

/**
 * The newest strokes, oldest first so later ones draw on top, and how many are on the board in all. A stroke
 * that doesn't fit `Stroke` is left out and logged.
 * @throws UnavailableError when Supabase cannot be reached or refuses the read.
 */
export async function getBoard(): Promise<Board> {
  const { data, error, count } = await v2()
    .from('doodle_strokes')
    .select(COLUMNS, { count: 'exact' })
    .order('created_at', { ascending: false })
    .limit(STROKES_SHOWN);
  if (error) throw new UnavailableError("The board couldn't be loaded.", { cause: error });
  const strokes = data.flatMap((row) => toStroke(row) ?? []).toReversed();
  return { strokes, total: count ?? strokes.length };
}

/**
 * Takes off the strokes drawn in the last 10 minutes, for when someone scribbles over the board. Returns how many.
 * @throws UnavailableError when it could not be done.
 */
export async function undoRecentStrokes(): Promise<number> {
  return removeStrokes('undo_recent_strokes', "The last 10 minutes couldn't be undone.");
}

/**
 * Takes every stroke off the board. Returns how many.
 * @throws UnavailableError when it could not be done.
 */
export async function clearBoard(): Promise<number> {
  return removeStrokes('clear_board', "The board couldn't be cleared.");
}

async function removeStrokes(fn: 'undo_recent_strokes' | 'clear_board', failure: string): Promise<number> {
  const { data, error } = await v2().rpc(fn);
  if (error || typeof data !== 'number') throw new UnavailableError(failure, { cause: error });
  return data;
}

/** What `watchBoard` reports: a stroke someone just drew, or that strokes were taken off. */
export type BoardListener = Readonly<{ onDrawn: (stroke: Stroke) => void; onRemoved: () => void }>;

/**
 * Reports each new stroke as it is drawn, and any strokes taken off, until the returned function is called. A new
 * stroke comes with the change itself, so the board grows without being read again.
 */
export function watchBoard(listener: BoardListener): () => void {
  const supabase = getSupabase();
  const table = { schema: 'v2', table: 'doodle_strokes' };
  const channel = supabase
    .channel('home-board')
    .on('postgres_changes', { event: 'INSERT', ...table }, (change) => {
      const stroke = toStroke(change.new);
      if (stroke) listener.onDrawn(stroke);
    })
    .on('postgres_changes', { event: 'DELETE', ...table }, listener.onRemoved)
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

function toStroke(row: unknown): Stroke | null {
  const parsed = StrokeSchema.safeParse(row);
  if (parsed.success) return parsed.data;
  const id = typeof row === 'object' && row !== null && 'id' in row ? row.id : undefined;
  const problems = parsed.error.issues.map((issue) => issue.path.join('.') || issue.message);
  console.warn('doodle_strokes.row_skipped', { id, problems });
  return null;
}
