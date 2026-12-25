export type VariantId =
  | 'chess_extinction'
  | 'chess_atomic'
  | 'chess_3check'
  | 'chess_setup';

export type VColor = 'w' | 'b';
export type VPieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

export interface VPiece {
  type: VPieceType;
  color: VColor;
}

export type VBoard = (VPiece | null)[][];

export interface VMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  promotion?: 'q' | 'r' | 'b' | 'n';
  captured?: VPiece | null;
}

export function createStandardChessBoard(): VBoard {
  const b: VBoard = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );
  const back: VPieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    b[0][c] = { type: back[c], color: 'b' };
    b[1][c] = { type: 'p', color: 'b' };
    b[6][c] = { type: 'p', color: 'w' };
    b[7][c] = { type: back[c], color: 'w' };
  }
  return b;
}

export function cloneVBoard(board: VBoard): VBoard {
  return board.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function getPseudoMoves(board: VBoard, r: number, c: number): VMove[] {
  const p = board[r][c];
  if (!p) return [];
  const moves: VMove[] = [];
  const { type, color } = p;

  const push = (toR: number, toC: number, promotion?: 'q' | 'r' | 'b' | 'n') => {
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
    const startRow = color === 'w' ? 6 : 1;
    const promoRow = color === 'w' ? 0 : 7;

    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      if (r + dir === promoRow) {
        for (const pr of ['q', 'r', 'b', 'n'] as const) push(r + dir, c, pr);
      } else {
        push(r + dir, c);
        if (r === startRow && !board[r + dir * 2][c]) {
          push(r + dir * 2, c);
        }
      }
    }

    for (const dc of [-1, 1]) {
      const nr = r + dir;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const target = board[nr][nc];
      if (target && target.color !== color) {
        if (nr === promoRow) {
          for (const pr of ['q', 'r', 'b', 'n'] as const) push(nr, nc, pr);
        } else {
          push(nr, nc);
        }
      }
    }
  } else if (type === 'n') {
    for (const [dr, dc] of [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.color !== color) push(nr, nc);
    }
  } else if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.color !== color) push(nr, nc);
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
          push(nr, nc);
        } else {
          if (target.color !== color) push(nr, nc);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

export function applyVariantMove(
  board: VBoard,
  move: VMove,
  variant: VariantId
): { nextBoard: VBoard; explodedCells: { r: number; c: number }[] } {
  const next = cloneVBoard(board);
  const moving = next[move.fromR][move.fromC];
  if (!moving) return { nextBoard: next, explodedCells: [] };

  const target = next[move.toR][move.toC];
  next[move.toR][move.toC] = move.promotion
    ? { type: move.promotion, color: moving.color }
    : moving;
  next[move.fromR][move.fromC] = null;

  const explodedCells: { r: number; c: number }[] = [];
  if (variant === 'chess_atomic' && target && target.type !== 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = move.toR + dr;
        const nc = move.toC + dc;
        if (inBounds(nr, nc)) {
          next[nr][nc] = null;
          explodedCells.push({ r: nr, c: nc });
        }
      }
    }
  }

  return { nextBoard: next, explodedCells };
}

export function hasKing(board: VBoard, color: VColor): boolean {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p?.type === 'k' && p.color === color) return true;
    }
  }
  return false;
}

export function countColorPieces(board: VBoard, color: VColor): number {
  let count = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === color) count++;
    }
  }
  return count;
}

export function isVKingInCheck(board: VBoard, color: VColor): boolean {
  let kr = -1;
  let kc = -1;
  const enemy: VColor = color === 'w' ? 'b' : 'w';

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p?.type === 'k' && p.color === color) {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === enemy) {
        if (
          getPseudoMoves(board, r, c).some(
            (m) => m.toR === kr && m.toC === kc
          )
        ) {
          return true;
        }
      }
    }
  }
  return false;
}

export function getVariantLegalMoves(
  board: VBoard,
  color: VColor,
  variant: VariantId
): VMove[] {
  const legal: VMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;

      for (const m of getPseudoMoves(board, r, c)) {
        if (variant === 'chess_extinction') {
          // No check rule in Extinction Chess!
          legal.push(m);
          continue;
        }

        const { nextBoard } = applyVariantMove(board, m, variant);
        if (variant === 'chess_atomic') {
          // Cannot blow up your own king
          if (!hasKing(nextBoard, color)) continue;
          // If enemy king blew up, that's a winning move even if check wasn't resolved
          if (!hasKing(nextBoard, color === 'w' ? 'b' : 'w')) {
            legal.push(m);
            continue;
          }
        }

        if (!isVKingInCheck(nextBoard, color)) {
          legal.push(m);
        }
      }
    }
  }

  return legal;
}

const V_VALUES: Record<VPieceType, number> = {
  k: 1000,
  q: 900,
  r: 500,
  b: 320,
  n: 300,
  p: 100,
};

export function findBestVariantMove(
  board: VBoard,
  aiColor: VColor,
  variant: VariantId
): VMove | null {
  const moves = getVariantLegalMoves(board, aiColor, variant);
  if (moves.length === 0) return null;

  const opp: VColor = aiColor === 'w' ? 'b' : 'w';
  let best = moves[0];
  let bestScore = -Infinity;

  for (const m of moves) {
    const { nextBoard } = applyVariantMove(board, m, variant);
    let score = 0;

    if (variant === 'chess_atomic' && !hasKing(nextBoard, opp)) {
      return m;
    }
    if (variant === 'chess_extinction' && countColorPieces(nextBoard, opp) === 0) {
      return m;
    }

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = nextBoard[r][c];
        if (!p) continue;
        const val = V_VALUES[p.type];
        score += p.color === aiColor ? val : -val;
      }
    }

    if (variant !== 'chess_extinction' && isVKingInCheck(nextBoard, opp)) {
      score += 80;
    }
    score += Math.random() * 8;

    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }

  return best;
}
