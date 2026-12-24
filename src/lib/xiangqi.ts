export type XiangqiColor = 'r' | 'b';
export type XiangqiPieceType = 'k' | 'a' | 'e' | 'h' | 'r' | 'c' | 'p';

export interface XiangqiPiece {
  type: XiangqiPieceType;
  color: XiangqiColor;
}

export type XiangqiBoard = (XiangqiPiece | null)[][];

export interface XiangqiMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  captured?: XiangqiPiece | null;
}

export const PIECE_LABELS: Record<
  XiangqiColor,
  Record<XiangqiPieceType, string>
> = {
  r: {
    k: '帥',
    a: '仕',
    e: '相',
    h: '傌',
    r: '俥',
    c: '炮',
    p: '兵',
  },
  b: {
    k: '將',
    a: '士',
    e: '象',
    h: '馬',
    r: '車',
    c: '砲',
    p: '卒',
  },
};

const PIECE_VALUES: Record<XiangqiPieceType, number> = {
  k: 10000,
  r: 900,
  c: 450,
  h: 400,
  e: 200,
  a: 200,
  p: 100,
};

export function createInitialBoard(): XiangqiBoard {
  const board: XiangqiBoard = Array.from({ length: 10 }, () =>
    Array.from({ length: 9 }, () => null)
  );

  const backRank: XiangqiPieceType[] = [
    'r',
    'h',
    'e',
    'a',
    'k',
    'a',
    'e',
    'h',
    'r',
  ];

  for (let c = 0; c < 9; c++) {
    board[0][c] = { type: backRank[c], color: 'b' };
    board[9][c] = { type: backRank[c], color: 'r' };
  }

  board[2][1] = { type: 'c', color: 'b' };
  board[2][7] = { type: 'c', color: 'b' };
  board[7][1] = { type: 'c', color: 'r' };
  board[7][7] = { type: 'c', color: 'r' };

  for (let c = 0; c < 9; c += 2) {
    board[3][c] = { type: 'p', color: 'b' };
    board[6][c] = { type: 'p', color: 'r' };
  }

  return board;
}

export function cloneBoard(board: XiangqiBoard): XiangqiBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function applyMove(
  board: XiangqiBoard,
  move: XiangqiMove
): XiangqiBoard {
  const next = cloneBoard(board);
  next[move.toR][move.toC] = next[move.fromR][move.fromC];
  next[move.fromR][move.fromC] = null;
  return next;
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 10 && c >= 0 && c < 9;
}

function inPalace(r: number, c: number, color: XiangqiColor): boolean {
  if (c < 3 || c > 5) return false;
  return color === 'b' ? r >= 0 && r <= 2 : r >= 7 && r <= 9;
}

function getPseudoMovesForPiece(
  board: XiangqiBoard,
  r: number,
  c: number
): XiangqiMove[] {
  const piece = board[r][c];
  if (!piece) return [];

  const moves: XiangqiMove[] = [];
  const { type, color } = piece;

  const pushIfValid = (toR: number, toC: number) => {
    if (!inBounds(toR, toC)) return;
    const target = board[toR][toC];
    if (!target || target.color !== color) {
      moves.push({ fromR: r, fromC: c, toR, toC, captured: target });
    }
  };

  if (type === 'k') {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(nr, nc, color)) pushIfValid(nr, nc);
    }
  } else if (type === 'a') {
    const dirs = [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (inPalace(nr, nc, color)) pushIfValid(nr, nc);
    }
  } else if (type === 'e') {
    const dirs = [
      [-2, -2],
      [-2, 2],
      [2, -2],
      [2, 2],
    ];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (color === 'b' && nr > 4) continue;
      if (color === 'r' && nr < 5) continue;
      if (board[r + dr / 2][c + dc / 2] !== null) continue;
      pushIfValid(nr, nc);
    }
  } else if (type === 'h') {
    const jumps = [
      [-2, -1, -1, 0],
      [-2, 1, -1, 0],
      [2, -1, 1, 0],
      [2, 1, 1, 0],
      [-1, -2, 0, -1],
      [1, -2, 0, -1],
      [-1, 2, 0, 1],
      [1, 2, 0, 1],
    ];
    for (const [dr, dc, lr, lc] of jumps) {
      const nr = r + dr;
      const nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      if (board[r + lr][c + lc] !== null) continue;
      pushIfValid(nr, nc);
    }
  } else if (type === 'r') {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, captured: null });
        } else {
          if (target.color !== color) {
            moves.push({
              fromR: r,
              fromC: c,
              toR: nr,
              toC: nc,
              captured: target,
            });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'c') {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      let jumped = false;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!jumped) {
          if (!target) {
            moves.push({
              fromR: r,
              fromC: c,
              toR: nr,
              toC: nc,
              captured: null,
            });
          } else {
            jumped = true;
          }
        } else if (target) {
          if (target.color !== color) {
            moves.push({
              fromR: r,
              fromC: c,
              toR: nr,
              toC: nc,
              captured: target,
            });
          }
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  } else if (type === 'p') {
    const forward = color === 'r' ? -1 : 1;
    pushIfValid(r + forward, c);
    const crossedRiver = color === 'r' ? r <= 4 : r >= 5;
    if (crossedRiver) {
      pushIfValid(r, c - 1);
      pushIfValid(r, c + 1);
    }
  }

  return moves;
}

export function isKingInCheck(
  board: XiangqiBoard,
  color: XiangqiColor
): boolean {
  let kr = -1;
  let kc = -1;
  let ekr = -1;
  let ekc = -1;
  const enemy: XiangqiColor = color === 'r' ? 'b' : 'r';

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (p?.type === 'k') {
        if (p.color === color) {
          kr = r;
          kc = c;
        } else {
          ekr = r;
          ekc = c;
        }
      }
    }
  }

  if (kr === -1) return true;

  // Flying General rule
  if (kc === ekc && ekr !== -1) {
    const minR = Math.min(kr, ekr) + 1;
    const maxR = Math.max(kr, ekr);
    let blocked = false;
    for (let r = minR; r < maxR; r++) {
      if (board[r][kc] !== null) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return true;
  }

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (p && p.color === enemy) {
        const enemyMoves = getPseudoMovesForPiece(board, r, c);
        if (enemyMoves.some((m) => m.toR === kr && m.toC === kc)) {
          return true;
        }
      }
    }
  }

  return false;
}

export function getLegalMoves(
  board: XiangqiBoard,
  color: XiangqiColor
): XiangqiMove[] {
  const legal: XiangqiMove[] = [];

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;

      const pseudo = getPseudoMovesForPiece(board, r, c);
      for (const m of pseudo) {
        const nextBoard = applyMove(board, m);
        if (!isKingInCheck(nextBoard, color)) {
          legal.push(m);
        }
      }
    }
  }

  return legal;
}

export function getLegalMovesForSquare(
  board: XiangqiBoard,
  r: number,
  c: number
): XiangqiMove[] {
  const p = board[r][c];
  if (!p) return [];
  return getPseudoMovesForPiece(board, r, c).filter((m) => {
    const nextBoard = applyMove(board, m);
    return !isKingInCheck(nextBoard, p.color);
  });
}

export function hasXiangqiAttackingPieces(board: XiangqiBoard): boolean {
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (
        p &&
        (p.type === 'r' || p.type === 'h' || p.type === 'c' || p.type === 'p')
      ) {
        return true;
      }
    }
  }
  return false;
}

function evaluateBoard(board: XiangqiBoard, perspective: XiangqiColor): number {
  let score = 0;

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;

      let val = PIECE_VALUES[p.type];
      if (p.type === 'p') {
        const crossed = p.color === 'r' ? r <= 4 : r >= 5;
        if (crossed) val += 75;
        if (c >= 3 && c <= 5) val += 20;
      } else if (p.type === 'h' || p.type === 'c') {
        if (c >= 2 && c <= 6) val += 15;
      }

      score += p.color === perspective ? val : -val;
    }
  }

  return score;
}

function orderMoves(moves: XiangqiMove[]): XiangqiMove[] {
  return [...moves].sort((a, b) => {
    const valA = a.captured ? PIECE_VALUES[a.captured.type] : 0;
    const valB = b.captured ? PIECE_VALUES[b.captured.type] : 0;
    return valB - valA;
  });
}

function minimax(
  board: XiangqiBoard,
  depth: number,
  alpha: number,
  beta: number,
  maximizingPlayer: boolean,
  turn: XiangqiColor,
  aiColor: XiangqiColor
): number {
  if (depth === 0) {
    return evaluateBoard(board, aiColor);
  }

  const moves = orderMoves(getLegalMoves(board, turn));
  if (moves.length === 0) {
    return maximizingPlayer ? -90000 - depth : 90000 + depth;
  }

  const nextTurn: XiangqiColor = turn === 'r' ? 'b' : 'r';

  if (maximizingPlayer) {
    let maxEval = -Infinity;
    for (const move of moves) {
      const evalScore = minimax(
        applyMove(board, move),
        depth - 1,
        alpha,
        beta,
        false,
        nextTurn,
        aiColor
      );
      if (evalScore > maxEval) maxEval = evalScore;
      if (evalScore > alpha) alpha = evalScore;
      if (beta <= alpha) break;
    }
    return maxEval;
  }

  let minEval = Infinity;
  for (const move of moves) {
    const evalScore = minimax(
      applyMove(board, move),
      depth - 1,
      alpha,
      beta,
      true,
      nextTurn,
      aiColor
    );
    if (evalScore < minEval) minEval = evalScore;
    if (evalScore < beta) beta = evalScore;
    if (beta <= alpha) break;
  }
  return minEval;
}

export function findBestXiangqiMove(
  board: XiangqiBoard,
  aiColor: XiangqiColor,
  depth: number,
  pickRandomTop = false
): XiangqiMove | null {
  const moves = orderMoves(getLegalMoves(board, aiColor));
  if (moves.length === 0) return null;

  const opponent: XiangqiColor = aiColor === 'r' ? 'b' : 'r';
  const scored: { move: XiangqiMove; score: number }[] = [];

  for (const move of moves) {
    const score = minimax(
      applyMove(board, move),
      Math.max(0, depth - 1),
      -Infinity,
      Infinity,
      false,
      opponent,
      aiColor
    );
    scored.push({ move, score });
  }

  scored.sort((a, b) => b.score - a.score);

  if (pickRandomTop && scored.length > 1) {
    const topCount = Math.min(3, scored.length);
    return scored[Math.floor(Math.random() * topCount)].move;
  }

  return scored[0].move;
}
