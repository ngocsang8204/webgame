export type ShogiSide = 's' | 'g'; // s = Sente (bottom), g = Gote (top)
export type ShogiBaseType = 'k' | 'r' | 'b' | 'g' | 's' | 'n' | 'l' | 'p';
export type ShogiPieceType =
  | ShogiBaseType
  | 'pr'
  | 'pb'
  | 'ps'
  | 'pn'
  | 'pl'
  | 'pp';

export interface ShogiPiece {
  type: ShogiPieceType;
  side: ShogiSide;
}

export type ShogiBoard = (ShogiPiece | null)[][]; // 9x9
export type ShogiHands = Record<ShogiSide, Record<Exclude<ShogiBaseType, 'k'>, number>>;

export interface ShogiMove {
  kind: 'move' | 'drop';
  fromR?: number;
  fromC?: number;
  toR: number;
  toC: number;
  promote?: boolean;
  dropType?: Exclude<ShogiBaseType, 'k'>;
  captured?: ShogiPiece | null;
}

export const SHOGI_KANJI: Record<ShogiPieceType, string> = {
  k: '玉',
  r: '飛',
  b: '角',
  g: '金',
  s: '銀',
  n: '桂',
  l: '香',
  p: '歩',
  pr: '龍',
  pb: '馬',
  ps: '全',
  pn: '圭',
  pl: '杏',
  pp: 'と',
};

export const SHOGI_NAMES: Record<ShogiPieceType, string> = {
  k: 'Vua',
  r: 'Xe',
  b: 'Tượng',
  g: 'Vàng',
  s: 'Bạc',
  n: 'Mã',
  l: 'Thương',
  p: 'Tốt',
  pr: 'Long Vương',
  pb: 'Long Mã',
  ps: 'Bạc Phong',
  pn: 'Mã Phong',
  pl: 'Thương Phong',
  pp: 'Tốt Phong',
};

const PIECE_VALUES: Record<ShogiPieceType, number> = {
  k: 10000,
  r: 900,
  pr: 1200,
  b: 800,
  pb: 1100,
  g: 500,
  s: 450,
  ps: 500,
  n: 350,
  pn: 480,
  l: 300,
  pl: 480,
  p: 100,
  pp: 450,
};

export function createEmptyHands(): ShogiHands {
  return {
    s: { r: 0, b: 0, g: 0, s: 0, n: 0, l: 0, p: 0 },
    g: { r: 0, b: 0, g: 0, s: 0, n: 0, l: 0, p: 0 },
  };
}

export function createInitialShogiBoard(): ShogiBoard {
  const b: ShogiBoard = Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => null)
  );

  const back: ShogiBaseType[] = ['l', 'n', 's', 'g', 'k', 'g', 's', 'n', 'l'];
  for (let c = 0; c < 9; c++) {
    b[0][c] = { type: back[c], side: 'g' };
    b[8][c] = { type: back[c], side: 's' };
    b[2][c] = { type: 'p', side: 'g' };
    b[6][c] = { type: 'p', side: 's' };
  }

  b[1][1] = { type: 'r', side: 'g' };
  b[1][7] = { type: 'b', side: 'g' };
  b[7][7] = { type: 'r', side: 's' };
  b[7][1] = { type: 'b', side: 's' };

  return b;
}

export function cloneShogiState(
  board: ShogiBoard,
  hands: ShogiHands
): { board: ShogiBoard; hands: ShogiHands } {
  return {
    board: board.map((row) => row.map((p) => (p ? { ...p } : null))),
    hands: {
      s: { ...hands.s },
      g: { ...hands.g },
    },
  };
}

export function demoteType(
  type: ShogiPieceType
): Exclude<ShogiBaseType, 'k'> | null {
  if (type === 'k') return null;
  if (type === 'pr') return 'r';
  if (type === 'pb') return 'b';
  if (type === 'ps') return 's';
  if (type === 'pn') return 'n';
  if (type === 'pl') return 'l';
  if (type === 'pp') return 'p';
  return type;
}

export function promoteType(type: ShogiPieceType): ShogiPieceType {
  if (type === 'r') return 'pr';
  if (type === 'b') return 'pb';
  if (type === 's') return 'ps';
  if (type === 'n') return 'pn';
  if (type === 'l') return 'pl';
  if (type === 'p') return 'pp';
  return type;
}

export function canPromotePiece(type: ShogiPieceType): boolean {
  return (
    type === 'r' ||
    type === 'b' ||
    type === 's' ||
    type === 'n' ||
    type === 'l' ||
    type === 'p'
  );
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 9 && c >= 0 && c < 9;
}

function isPromoZone(r: number, side: ShogiSide): boolean {
  return side === 's' ? r <= 2 : r >= 6;
}

function mustPromoteOnLanding(
  type: ShogiPieceType,
  toR: number,
  side: ShogiSide
): boolean {
  if (type === 'p' || type === 'l') {
    return side === 's' ? toR === 0 : toR === 8;
  }
  if (type === 'n') {
    return side === 's' ? toR <= 1 : toR >= 7;
  }
  return false;
}

function getPseudoMovesForSquare(
  board: ShogiBoard,
  r: number,
  c: number
): ShogiMove[] {
  const piece = board[r][c];
  if (!piece) return [];

  const { type, side } = piece;
  const fwd = side === 's' ? -1 : 1;
  const moves: ShogiMove[] = [];

  const addMove = (toR: number, toC: number) => {
    if (!inBounds(toR, toC)) return;
    const target = board[toR][toC];
    if (target && target.side === side) return;

    const canProm =
      canPromotePiece(type) &&
      (isPromoZone(r, side) || isPromoZone(toR, side));
    const forced = mustPromoteOnLanding(type, toR, side);

    if (forced) {
      moves.push({
        kind: 'move',
        fromR: r,
        fromC: c,
        toR,
        toC,
        promote: true,
        captured: target,
      });
    } else if (canProm) {
      moves.push({
        kind: 'move',
        fromR: r,
        fromC: c,
        toR,
        toC,
        promote: true,
        captured: target,
      });
      moves.push({
        kind: 'move',
        fromR: r,
        fromC: c,
        toR,
        toC,
        promote: false,
        captured: target,
      });
    } else {
      moves.push({
        kind: 'move',
        fromR: r,
        fromC: c,
        toR,
        toC,
        promote: false,
        captured: target,
      });
    }
  };

  const addRay = (dr: number, dc: number) => {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const t = board[nr][nc];
      if (!t) {
        addMove(nr, nc);
      } else {
        if (t.side !== side) addMove(nr, nc);
        break;
      }
      nr += dr;
      nc += dc;
    }
  };

  const goldSteps = [
    [fwd, -1],
    [fwd, 0],
    [fwd, 1],
    [0, -1],
    [0, 1],
    [-fwd, 0],
  ];

  if (type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr !== 0 || dc !== 0) addMove(r + dr, c + dc);
      }
    }
  } else if (
    type === 'g' ||
    type === 'ps' ||
    type === 'pn' ||
    type === 'pl' ||
    type === 'pp'
  ) {
    for (const [dr, dc] of goldSteps) addMove(r + dr, c + dc);
  } else if (type === 's') {
    for (const [dr, dc] of [
      [fwd, -1],
      [fwd, 0],
      [fwd, 1],
      [-fwd, -1],
      [-fwd, 1],
    ]) {
      addMove(r + dr, c + dc);
    }
  } else if (type === 'n') {
    addMove(r + fwd * 2, c - 1);
    addMove(r + fwd * 2, c + 1);
  } else if (type === 'p') {
    addMove(r + fwd, c);
  } else if (type === 'l') {
    addRay(fwd, 0);
  } else if (type === 'r' || type === 'pr') {
    addRay(-1, 0);
    addRay(1, 0);
    addRay(0, -1);
    addRay(0, 1);
    if (type === 'pr') {
      addMove(r - 1, c - 1);
      addMove(r - 1, c + 1);
      addMove(r + 1, c - 1);
      addMove(r + 1, c + 1);
    }
  } else if (type === 'b' || type === 'pb') {
    addRay(-1, -1);
    addRay(-1, 1);
    addRay(1, -1);
    addRay(1, 1);
    if (type === 'pb') {
      addMove(r - 1, c);
      addMove(r + 1, c);
      addMove(r, c - 1);
      addMove(r, c + 1);
    }
  }

  return moves;
}

export function applyShogiMove(
  board: ShogiBoard,
  hands: ShogiHands,
  side: ShogiSide,
  move: ShogiMove
): { board: ShogiBoard; hands: ShogiHands } {
  const next = cloneShogiState(board, hands);

  if (move.kind === 'drop' && move.dropType) {
    next.hands[side][move.dropType] = Math.max(
      0,
      next.hands[side][move.dropType] - 1
    );
    next.board[move.toR][move.toC] = { type: move.dropType, side };
    return next;
  }

  if (move.fromR !== undefined && move.fromC !== undefined) {
    const moving = next.board[move.fromR][move.fromC];
    if (!moving) return next;

    const target = next.board[move.toR][move.toC];
    if (target) {
      const base = demoteType(target.type);
      if (base) next.hands[side][base] += 1;
    }

    next.board[move.fromR][move.fromC] = null;
    next.board[move.toR][move.toC] = {
      type: move.promote ? promoteType(moving.type) : moving.type,
      side,
    };
  }

  return next;
}

export function isShogiKingInCheck(
  board: ShogiBoard,
  side: ShogiSide
): boolean {
  let kr = -1;
  let kc = -1;
  const enemy: ShogiSide = side === 's' ? 'g' : 's';

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (p?.type === 'k' && p.side === side) {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (p && p.side === enemy) {
        if (
          getPseudoMovesForSquare(board, r, c).some(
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

export function getShogiLegalMoves(
  board: ShogiBoard,
  hands: ShogiHands,
  side: ShogiSide
): ShogiMove[] {
  const legal: ShogiMove[] = [];

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.side !== side) continue;
      for (const m of getPseudoMovesForSquare(board, r, c)) {
        const res = applyShogiMove(board, hands, side, m);
        if (!isShogiKingInCheck(res.board, side)) {
          legal.push(m);
        }
      }
    }
  }

  // Drops
  const hand = hands[side];
  const dropTypes = (Object.keys(hand) as Exclude<ShogiBaseType, 'k'>[]).filter(
    (t) => hand[t] > 0
  );

  for (const dt of dropTypes) {
    for (let r = 0; r < 9; r++) {
      if (mustPromoteOnLanding(dt, r, side)) continue;
      for (let c = 0; c < 9; c++) {
        if (board[r][c] !== null) continue;
        // Nifu rule for pawns
        if (dt === 'p') {
          let hasPawnInCol = false;
          for (let rr = 0; rr < 9; rr++) {
            const cp = board[rr][c];
            if (cp && cp.side === side && cp.type === 'p') {
              hasPawnInCol = true;
              break;
            }
          }
          if (hasPawnInCol) continue;
        }

        const dropMove: ShogiMove = {
          kind: 'drop',
          toR: r,
          toC: c,
          dropType: dt,
        };
        const res = applyShogiMove(board, hands, side, dropMove);
        if (!isShogiKingInCheck(res.board, side)) {
          legal.push(dropMove);
        }
      }
    }
  }

  return legal;
}

function evaluateShogi(
  board: ShogiBoard,
  hands: ShogiHands,
  aiSide: ShogiSide
): number {
  let score = 0;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = PIECE_VALUES[p.type];
      score += p.side === aiSide ? val : -val;
    }
  }

  for (const side of ['s', 'g'] as const) {
    const h = hands[side];
    for (const k of Object.keys(h) as Exclude<ShogiBaseType, 'k'>[]) {
      const val = h[k] * PIECE_VALUES[k] * 0.9;
      score += side === aiSide ? val : -val;
    }
  }

  return score;
}

export function findBestShogiMove(
  board: ShogiBoard,
  hands: ShogiHands,
  aiSide: ShogiSide
): ShogiMove | null {
  const moves = getShogiLegalMoves(board, hands, aiSide);
  if (moves.length === 0) return null;

  moves.sort((a, b) => {
    const va =
      (a.captured ? PIECE_VALUES[a.captured.type] : 0) + (a.promote ? 200 : 0);
    const vb =
      (b.captured ? PIECE_VALUES[b.captured.type] : 0) + (b.promote ? 200 : 0);
    return vb - va;
  });

  // Evaluate top 28 candidates with 1-ply opponent response (fast & smart)
  const topCandidates = moves.slice(0, 28);
  const opp: ShogiSide = aiSide === 's' ? 'g' : 's';
  let bestMove = topCandidates[0];
  let bestScore = -Infinity;

  for (const m of topCandidates) {
    const after = applyShogiMove(board, hands, aiSide, m);
    const oppMoves = getShogiLegalMoves(after.board, after.hands, opp);
    if (oppMoves.length === 0) {
      return m; // Immediate checkmate!
    }

    // Best opponent capture/reply estimate
    let worstForAi = evaluateShogi(after.board, after.hands, aiSide);
    const oppTop = oppMoves
      .filter((om) => om.captured || om.promote)
      .slice(0, 8);

    for (const om of oppTop) {
      const afterOpp = applyShogiMove(after.board, after.hands, opp, om);
      const s = evaluateShogi(afterOpp.board, afterOpp.hands, aiSide);
      if (s < worstForAi) worstForAi = s;
    }

    if (worstForAi > bestScore) {
      bestScore = worstForAi;
      bestMove = m;
    }
  }

  return bestMove;
}
