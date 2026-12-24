export type QCColor = 'w' | 'b';
export type QCPieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';
export type QCPromotionType = 'q' | 'r' | 'b' | 'n';

export interface QCPiece {
  type: QCPieceType;
  color: QCColor;
}

export type QCBoard = (QCPiece | null)[][]; // 6 rows x 5 cols

export interface QCMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  promotion?: QCPromotionType;
  captured?: QCPiece | null;
}

export interface QCRolledPiece {
  id: string;
  type: Exclude<QCPieceType, 'k'>;
  cost: number;
}

export const QC_PIECE_COSTS: Record<Exclude<QCPieceType, 'k'>, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

export const QC_PIECE_NAMES: Record<QCPieceType, string> = {
  k: 'Vua',
  q: 'Hậu',
  r: 'Xe',
  b: 'Tượng',
  n: 'Mã',
  p: 'Tốt',
};

export const QC_MAX_PIECES = 5;
export const QC_MAX_POINTS = 15;
export const QC_DRAFT_SECONDS = 45;
export const QC_PLACE_SECONDS = 30;

export function createEmptyQCBoard(): QCBoard {
  return Array.from({ length: 6 }, () => Array.from({ length: 5 }, () => null));
}

export function cloneQCBoard(board: QCBoard): QCBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

/**
 * Roll 8 random pieces from the pool:
 * Max counts: 8 pawns, 2 rooks, 2 knights, 2 bishops, 1 queen (total pool = 15).
 */
export function rollEightPieces(prefix = 'p'): QCRolledPiece[] {
  const pool: Exclude<QCPieceType, 'k'>[] = [
    'p',
    'p',
    'p',
    'p',
    'p',
    'p',
    'p',
    'p',
    'r',
    'r',
    'n',
    'n',
    'b',
    'b',
    'q',
  ];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, 8).map((type, idx) => ({
    id: `${prefix}-${idx}-${type}`,
    type,
    cost: QC_PIECE_COSTS[type],
  }));
}

export function autoPickDraft(rolled: QCRolledPiece[]): QCRolledPiece[] {
  const sorted = [...rolled].sort((a, b) => b.cost - a.cost);
  const picked: QCRolledPiece[] = [];
  let totalCost = 0;

  for (const item of sorted) {
    if (picked.length >= QC_MAX_PIECES) break;
    if (totalCost + item.cost <= QC_MAX_POINTS) {
      picked.push(item);
      totalCost += item.cost;
    }
  }
  return picked;
}

export function autoPlacePieces(
  board: QCBoard,
  color: QCColor,
  piecesToPlace: QCPieceType[]
): QCBoard {
  const next = cloneQCBoard(board);
  const allowedRows = color === 'w' ? [4, 5] : [0, 1];
  const emptySquares: { r: number; c: number }[] = [];

  for (const r of allowedRows) {
    for (let c = 0; c < 5; c++) {
      if (!next[r][c]) emptySquares.push({ r, c });
    }
  }

  for (let i = emptySquares.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [emptySquares[i], emptySquares[j]] = [emptySquares[j], emptySquares[i]];
  }

  for (const type of piecesToPlace) {
    const sq = emptySquares.pop();
    if (!sq) break;
    next[sq.r][sq.c] = { type, color };
  }

  return next;
}

export function applyQCMove(board: QCBoard, move: QCMove): QCBoard {
  const next = cloneQCBoard(board);
  const moving = next[move.fromR][move.fromC];
  if (!moving) return next;
  next[move.toR][move.toC] = move.promotion
    ? { type: move.promotion, color: moving.color }
    : moving;
  next[move.fromR][move.fromC] = null;
  return next;
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 6 && c >= 0 && c < 5;
}

function getPseudoMovesForSquare(
  board: QCBoard,
  r: number,
  c: number
): QCMove[] {
  const piece = board[r][c];
  if (!piece) return [];

  const moves: QCMove[] = [];
  const { type, color } = piece;

  const pushMove = (
    toR: number,
    toC: number,
    promotion?: QCPromotionType
  ) => {
    moves.push({
      fromR: r,
      fromC: c,
      toR,
      toC,
      promotion,
      captured: board[toR][toC],
    });
  };

  if (type === 'p') {
    const dir = color === 'w' ? -1 : 1;
    const promoRow = color === 'w' ? 0 : 5;
    const nr = r + dir;

    if (inBounds(nr, c) && !board[nr][c]) {
      if (nr === promoRow) {
        for (const p of ['q', 'r', 'b', 'n'] as const) pushMove(nr, c, p);
      } else {
        pushMove(nr, c);
      }
    }

    for (const dc of [-1, 1]) {
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (target && target.color !== color) {
        if (nr === promoRow) {
          for (const p of ['q', 'r', 'b', 'n'] as const) pushMove(nr, nc, p);
        } else {
          pushMove(nr, nc);
        }
      }
    }
  } else if (type === 'n') {
    const jumps = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (!target || target.color !== color) pushMove(nr, nc);
    }
  } else if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const target = board[nr][nc];
        if (!target || target.color !== color) pushMove(nr, nc);
      }
    }
  } else {
    const dirs: [number, number][] = [];
    if (type === 'r' || type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }
    if (type === 'b' || type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          pushMove(nr, nc);
        } else {
          if (target.color !== color) pushMove(nr, nc);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

export function isQCKingInCheck(board: QCBoard, color: QCColor): boolean {
  let kr = -1;
  let kc = -1;
  const enemy: QCColor = color === 'w' ? 'b' : 'w';

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const p = board[r][c];
      if (p?.type === 'k' && p.color === color) {
        kr = r;
        kc = c;
      }
    }
  }

  if (kr === -1) return true;

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const p = board[r][c];
      if (p && p.color === enemy) {
        const enemyMoves = getPseudoMovesForSquare(board, r, c);
        if (enemyMoves.some((m) => m.toR === kr && m.toC === kc)) {
          return true;
        }
      }
    }
  }

  return false;
}

export function getQCLegalMoves(board: QCBoard, color: QCColor): QCMove[] {
  const legal: QCMove[] = [];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;
      for (const m of getPseudoMovesForSquare(board, r, c)) {
        if (!isQCKingInCheck(applyQCMove(board, m), color)) {
          legal.push(m);
        }
      }
    }
  }
  return legal;
}

export function getQCLegalMovesForSquare(
  board: QCBoard,
  r: number,
  c: number
): QCMove[] {
  const p = board[r][c];
  if (!p) return [];
  return getPseudoMovesForSquare(board, r, c).filter(
    (m) => !isQCKingInCheck(applyQCMove(board, m), p.color)
  );
}

export function isQCInsufficientMaterial(board: QCBoard): boolean {
  const nonKings: { type: QCPieceType; color: QCColor; sqColor: number }[] = [];

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const p = board[r][c];
      if (p && p.type !== 'k') {
        nonKings.push({ type: p.type, color: p.color, sqColor: (r + c) % 2 });
      }
    }
  }

  if (nonKings.length === 0) return true;
  if (
    nonKings.length === 1 &&
    (nonKings[0].type === 'b' || nonKings[0].type === 'n')
  ) {
    return true;
  }
  if (
    nonKings.length === 2 &&
    nonKings[0].type === 'b' &&
    nonKings[1].type === 'b' &&
    nonKings[0].color !== nonKings[1].color &&
    nonKings[0].sqColor === nonKings[1].sqColor
  ) {
    return true;
  }

  return false;
}

const EVAL_VALUES: Record<QCPieceType, number> = {
  k: 10000,
  q: 900,
  r: 500,
  b: 320,
  n: 300,
  p: 100,
};

function evaluateQCBoard(board: QCBoard, perspective: QCColor): number {
  let score = 0;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = EVAL_VALUES[p.type];
      if (p.type === 'p') {
        val += (p.color === 'w' ? 5 - r : r) * 15;
      }
      score += p.color === perspective ? val : -val;
    }
  }
  return score;
}

function qcMinimax(
  board: QCBoard,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  turn: QCColor,
  aiColor: QCColor
): number {
  if (depth === 0) return evaluateQCBoard(board, aiColor);

  const moves = getQCLegalMoves(board, turn);
  if (moves.length === 0) {
    if (isQCKingInCheck(board, turn)) {
      return maximizing ? -90000 - depth : 90000 + depth;
    }
    return 0;
  }

  const nextTurn: QCColor = turn === 'w' ? 'b' : 'w';
  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      const val = qcMinimax(
        applyQCMove(board, m),
        depth - 1,
        alpha,
        beta,
        false,
        nextTurn,
        aiColor
      );
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const m of moves) {
    const val = qcMinimax(
      applyQCMove(board, m),
      depth - 1,
      alpha,
      beta,
      true,
      nextTurn,
      aiColor
    );
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return best;
}

export function findBestQCMove(
  board: QCBoard,
  aiColor: QCColor,
  depth = 2
): QCMove | null {
  const moves = getQCLegalMoves(board, aiColor);
  if (moves.length === 0) return null;

  moves.sort((a, b) => {
    const va = a.captured ? EVAL_VALUES[a.captured.type] : 0;
    const vb = b.captured ? EVAL_VALUES[b.captured.type] : 0;
    return vb - va;
  });

  const opponent: QCColor = aiColor === 'w' ? 'b' : 'w';
  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const m of moves) {
    const score = qcMinimax(
      applyQCMove(board, m),
      Math.max(0, depth - 1),
      -Infinity,
      Infinity,
      false,
      opponent,
      aiColor
    );
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }

  return bestMove;
}
