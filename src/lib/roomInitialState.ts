import { Chess } from 'chess.js';
import type { RoomGameType } from '@/lib/rooms';
import { createInitialBoard } from '@/lib/xiangqi';
import { createEmptyQCBoard, rollEightPieces } from '@/lib/quickchess';
import { createInitialCheckersBoard } from '@/lib/checkers';
import { createInitialOAnQuan } from '@/lib/oanquan';
import { createEmptyHands, createInitialShogiBoard } from '@/lib/shogi';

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
  if (gameType === 'anmay') {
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
  if (gameType === 'shogi') {
    return JSON.stringify({
      board: createInitialShogiBoard(),
      hands: createEmptyHands(),
      turn: 's',
    });
  }
  if (gameType === 'baucua') {
    return JSON.stringify({
      round: 1,
      hostPicks: [],
      guestPicks: [],
      dice: null,
      hostPoints: 0,
      guestPoints: 0,
      lastSummary: '',
    });
  }
  if (gameType === 'caro') {
    return JSON.stringify({
      board: Array.from({ length: 15 }, () =>
        Array.from({ length: 15 }, () => null)
      ),
      turn: 'X',
      lastMove: null,
    });
  }
  if (gameType === 'checkers') {
    return JSON.stringify({
      board: createInitialCheckersBoard(),
      turn: 'r',
      mustContinue: null,
    });
  }
  // oanquan
  return JSON.stringify(createInitialOAnQuan());
}
