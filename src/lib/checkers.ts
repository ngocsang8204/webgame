export type CheckerColor = 'r' | 'b';

export interface CheckerPiece {
  color: CheckerColor;
  king: boolean;
}

export type CheckerBoard = (CheckerPiece | null)[][];

export interface CheckerMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  capturedR?: number;
  capturedC?: number;
}

export function createInitialCheckersBoard(): CheckerBoard {
  const board: CheckerBoard = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 !== 1) continue;
      if (r < 3) board[r][c] = { color: 'b', king: false };
      else if (r > 4) board[r][c] = { color: 'r', king: false };
    }
  }

  return board;
}

export function cloneCheckersBoard(board: CheckerBoard): CheckerBoard {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function getCheckerCapturesForSquare(
  board: CheckerBoard,
  r: number,
  c: number
): CheckerMove[] {
  const piece = board[r][c];
  if (!piece) return [];

  const dirs = piece.king
    ? [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ]
    : piece.color === 'r'
      ? [
          [-1, -1],
          [-1, 1],
        ]
      : [
          [1, -1],
          [1, 1],
        ];

  const captures: CheckerMove[] = [];
  for (const [dr, dc] of dirs) {
    const mr = r + dr;
    const mc = c + dc;
    const lr = r + dr * 2;
    const lc = c + dc * 2;
    if (!inBounds(lr, lc)) continue;
    const mid = board[mr][mc];
    if (mid && mid.color !== piece.color && !board[lr][lc]) {
      captures.push({
        fromR: r,
        fromC: c,
        toR: lr,
        toC: lc,
        capturedR: mr,
        capturedC: mc,
      });
    }
  }
  return captures;
}

export function getCheckerLegalMoves(
  board: CheckerBoard,
  color: CheckerColor,
  mustContinueFrom: { r: number; c: number } | null = null
): CheckerMove[] {
  if (mustContinueFrom) {
    return getCheckerCapturesForSquare(
      board,
      mustContinueFrom.r,
      mustContinueFrom.c
    );
  }

  const allCaptures: CheckerMove[] = [];
  const allSteps: CheckerMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;

      const caps = getCheckerCapturesForSquare(board, r, c);
      allCaptures.push(...caps);

      if (allCaptures.length === 0) {
        const dirs = p.king
          ? [
              [-1, -1],
              [-1, 1],
              [1, -1],
              [1, 1],
            ]
          : color === 'r'
            ? [
                [-1, -1],
                [-1, 1],
              ]
            : [
                [1, -1],
                [1, 1],
              ];
        for (const [dr, dc] of dirs) {
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(nr, nc) && !board[nr][nc]) {
            allSteps.push({ fromR: r, fromC: c, toR: nr, toC: nc });
          }
        }
      }
    }
  }

  return allCaptures.length > 0 ? allCaptures : allSteps;
}

export function applyCheckerMove(
  board: CheckerBoard,
  move: CheckerMove
): { nextBoard: CheckerBoard; promoted: boolean; canContinueJump: boolean } {
  const nextBoard = cloneCheckersBoard(board);
  const piece = nextBoard[move.fromR][move.fromC];
  if (!piece) {
    return { nextBoard, promoted: false, canContinueJump: false };
  }

  nextBoard[move.fromR][move.fromC] = null;
  let promoted = false;

  if (move.capturedR !== undefined && move.capturedC !== undefined) {
    nextBoard[move.capturedR][move.capturedC] = null;
  }

  const reachesEnd =
    (piece.color === 'r' && move.toR === 0) ||
    (piece.color === 'b' && move.toR === 7);

  if (!piece.king && reachesEnd) {
    piece.king = true;
    promoted = true;
  }

  nextBoard[move.toR][move.toC] = piece;

  const wasCapture = move.capturedR !== undefined;
  const canContinueJump =
    wasCapture &&
    !promoted &&
    getCheckerCapturesForSquare(nextBoard, move.toR, move.toC).length > 0;

  return { nextBoard, promoted, canContinueJump };
}

function evaluateCheckers(board: CheckerBoard, aiColor: CheckerColor): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = p.king ? 180 : 100 + (p.color === 'b' ? r * 4 : (7 - r) * 4);
      score += p.color === aiColor ? val : -val;
    }
  }
  return score;
}

function checkersMinimax(
  board: CheckerBoard,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  turn: CheckerColor,
  aiColor: CheckerColor,
  mustContinue: { r: number; c: number } | null
): number {
  const moves = getCheckerLegalMoves(board, turn, mustContinue);
  if (moves.length === 0) {
    return maximizing ? -50000 - depth : 50000 + depth;
  }
  if (depth === 0) {
    return evaluateCheckers(board, aiColor);
  }

  const opp: CheckerColor = turn === 'r' ? 'b' : 'r';

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const { nextBoard, canContinueJump } = applyCheckerMove(board, m);
      const val = canContinueJump
        ? checkersMinimax(
            nextBoard,
            depth,
            alpha,
            beta,
            true,
            turn,
            aiColor,
            { r: m.toR, c: m.toC }
          )
        : checkersMinimax(
            nextBoard,
            depth - 1,
            alpha,
            beta,
            false,
            opp,
            aiColor,
            null
          );
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const m of moves) {
    const { nextBoard, canContinueJump } = applyCheckerMove(board, m);
    const val = canContinueJump
      ? checkersMinimax(
          nextBoard,
          depth,
          alpha,
          beta,
          false,
          turn,
          aiColor,
          { r: m.toR, c: m.toC }
        )
      : checkersMinimax(
          nextBoard,
          depth - 1,
          alpha,
          beta,
          true,
          opp,
          aiColor,
          null
        );
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return best;
}

export function findBestCheckerMove(
  board: CheckerBoard,
  aiColor: CheckerColor,
  mustContinue: { r: number; c: number } | null = null
): CheckerMove | null {
  const moves = getCheckerLegalMoves(board, aiColor, mustContinue);
  if (moves.length === 0) return null;

  const opp: CheckerColor = aiColor === 'r' ? 'b' : 'r';
  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const m of moves) {
    const { nextBoard, canContinueJump } = applyCheckerMove(board, m);
    const score = canContinueJump
      ? checkersMinimax(
          nextBoard,
          3,
          -Infinity,
          Infinity,
          true,
          aiColor,
          aiColor,
          { r: m.toR, c: m.toC }
        )
      : checkersMinimax(nextBoard, 2, -Infinity, Infinity, false, opp, aiColor, null);
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }

  return bestMove;
}
