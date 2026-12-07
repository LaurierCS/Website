/**
 * The LCS Paint board, loaded by TanStack Query and kept live: a stroke someone draws is added to it as it comes
 * in, and the board is read again when strokes are taken off. Also undoing the last 10 minutes and clearing it.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { clearBoard, getBoard, undoRecentStrokes, watchBoard } from '../lib/data/doodles';
import type { Board } from '../types/doodle';

const BOARD_KEY = ['doodle-board'] as const;

/** What is on the board, updating live while it is shown. */
export function useDoodleBoard() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      watchBoard({
        onDrawn: (stroke) =>
          queryClient.setQueryData<Board>(BOARD_KEY, (board) =>
            board && !board.strokes.some((drawn) => drawn.id === stroke.id)
              ? { strokes: [...board.strokes, stroke], total: board.total + 1 }
              : board,
          ),
        onRemoved: () => void queryClient.invalidateQueries({ queryKey: BOARD_KEY }),
      }),
    [queryClient],
  );
  return useQuery({ queryKey: BOARD_KEY, queryFn: getBoard });
}

function useRefreshBoard() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: BOARD_KEY });
}

export function useUndoRecentStrokes() {
  const refresh = useRefreshBoard();
  return useMutation({ mutationFn: undoRecentStrokes, onSuccess: refresh });
}

export function useClearBoard() {
  const refresh = useRefreshBoard();
  return useMutation({ mutationFn: clearBoard, onSuccess: refresh });
}
