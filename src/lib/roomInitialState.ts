import { Chess } from 'chess.js';
import type { RoomGameType } from '@/lib/rooms';
import { createInitialBoard } from '@/lib/xiangqi';
import { createEmptyQCBoard, rollEightPieces } from '@/lib/quickchess';

export function buildInitialRoomState(gameType: RoomGameType): string {
  if (gameType === 'chess') {
    return JSON.stringify({ fen: new Chess().fen(), lastMove: null });
  }
  if (gameType === 'xiangqi') {
    return JSON.stringify({
      board: createInitialBoard(),
      turn: 'r',
      lastMove: null,
    });
  }
  if (gameType === 'quickchess') {
    return JSON.stringify({
      phase: 'w_draft',
      board: createEmptyQCBoard(),
      turn: 'w',
      lastMove: null,
      wRolled: rollEightPieces('w'),
      bRolled: rollEightPieces('b'),
    });
  }
  return JSON.stringify({
    round: 1,
    hostTens: 2,
    hostHasSpecial: true,
    guestTens: 2,
    guestHasSpecial: true,
    hostPick: null,
    guestPick: null,
    lastReveal: null,
  });
}
