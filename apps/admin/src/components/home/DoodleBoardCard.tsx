/**
 * The doodle board card on the Home page: the switch that lets visitors draw or stops them, the board as it is
 * now (new strokes appear as they're drawn), and the two ways to tidy it: take off the last 10 minutes, or clear
 * it all after asking. Turning drawing off hides the Paint window on the site but keeps the board.
 */
import { useState } from 'react';
import { useClearBoard, useUndoRecentStrokes } from '../../hooks/useDoodleBoard';
import { useSetDrawingOn } from '../../hooks/useHomeSettings';
import { messageFor } from '../../lib/server/errors';
import type { Board } from '../../types/doodle';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Switch } from '../ui/Switch';
import { DoodleBoard } from './DoodleBoard';

const strokesWord = (count: number) => (count === 1 ? '1 stroke' : `${count} strokes`);

/** What undoing did, in words. */
function undoneText(removed: number): string {
  return removed === 0 ? 'Nothing was drawn in the last 10 minutes.' : `Took ${strokesWord(removed)} off the board.`;
}

type DoodleBoardCardProps = { drawingOn: boolean; board: Board };

export function DoodleBoardCard({ drawingOn, board }: DoodleBoardCardProps) {
  const toggle = useSetDrawingOn();
  const undo = useUndoRecentStrokes();
  const clear = useClearBoard();
  const [clearing, setClearing] = useState(false);
  const failure = toggle.error ?? undo.error;

  return (
    <section aria-labelledby="board-title" className="grid content-start gap-5 rounded-card bg-slate px-5 py-5 sm:px-7 sm:py-6.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 id="board-title" className="text-2xl font-extrabold">
            Doodle board
          </h2>
          <p className="text-sm text-text-2">
            {drawingOn
              ? 'Visitors draw here live. Everything stays until it is cleared.'
              : 'Drawing is off: the home page hides the Paint window. The board stays as it is.'}
          </p>
        </div>
        <Switch
          checked={drawingOn}
          saving={toggle.isPending}
          label="Let visitors draw"
          stateText={drawingOn ? 'Drawing on' : 'Drawing off'}
          onChange={(on) => toggle.mutate(on)}
        />
      </div>

      <DoodleBoard strokes={board.strokes} label={`The board, with ${strokesWord(board.total)}`} />
      <p className="font-display text-sm font-bold text-text-2">{strokesWord(board.total)} on the board</p>

      {failure && (
        <p role="alert" className="text-sm font-medium text-danger-soft">
          {messageFor(failure)}
        </p>
      )}
      {undo.isSuccess && (
        <p role="status" className="text-sm font-medium text-text-2">
          {undoneText(undo.data)}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <Button variant="quiet" size="small" disabled={undo.isPending} onClick={() => undo.mutate()}>
          {undo.isPending ? 'Undoing…' : 'Undo the last 10 minutes'}
        </Button>
        <Button variant="danger-quiet" size="small" disabled={board.total === 0} onClick={() => setClearing(true)}>
          Clear the board
        </Button>
      </div>

      {clearing && (
        <ConfirmDialog
          kind="delete"
          question="Clear the board?"
          detail={`All ${strokesWord(board.total)} come off every visitor's screen.`}
          confirmLabel="Clear the board"
          pendingLabel="Clearing…"
          pending={clear.isPending}
          error={clear.isError ? messageFor(clear.error) : null}
          onConfirm={() => clear.mutate(undefined, { onSuccess: () => setClearing(false) })}
          onCancel={() => {
            clear.reset();
            setClearing(false);
          }}
        />
      )}
    </section>
  );
}
